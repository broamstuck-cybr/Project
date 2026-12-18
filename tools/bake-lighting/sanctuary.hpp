// Sanctuary transport. Direct sunlight stays in the live shadow pass. We solve
// sky visibility, local lanterns, a tangent moment and multi-bounce colour
// independently so the clock can dim electric light without tinting the sky.
namespace sanctuary {
constexpr int nx=31, ny=11, nz=33, count=nx*ny*nz;
constexpr float pi=3.14159265f;
const V amber{1,.425f,.105f};
// WHY: Project only indirect energy for the reference sun at 16:30. Direct shadows move live.
const V afternoon=V{.70821f,.49187f,-1.f}.unit();
struct LightField {
 float sky=0, lamp=0, sun=0;
 V energy{}, moment{};
 void add(float weight,V dir,bool open,V bounced,float reflected) {
  if(open) { sky+=weight; moment=moment+dir*weight; }
  energy=energy+bounced*weight;
  sun+=reflected*weight;
 }
};
struct Pixel {uint8_t r,g,b,a;};
uint8_t u8(float x){return uint8_t(clamp(x*255.f+.5f,0.f,255.f));}
uint8_t pack(float x){return u8(sqrtf(x/(x+1.f)));}
Pixel primary(const LightField &f,V n){
 V u=(fabsf(n.y)>.85f?V{1,0,0}:V{0,1,0}).cross(n).unit();
 V v=n.cross(u);
 return {u8(f.sky),pack(f.lamp),u8(.5f+f.moment.dot(u)),u8(.5f+f.moment.dot(v))};
}
Pixel secondary(const LightField &f){
 return {pack(f.energy.x),pack(f.energy.y),pack(f.energy.z),pack(f.sun)};
}
void output(string name,const vector<Pixel> &pixels){
 ofstream f("public/lighting/"+name+".bin",ios::binary);
 f.write((const char*)pixels.data(),pixels.size()*sizeof(Pixel));
 if(!f)throw runtime_error("write failed: "+name);
}
const V axes[6]={{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{0,0,1},{0,0,-1}};
// Evaluate visibility only once per lamp even when projecting onto all six lobes.
void localLight(V p,const V* normals,LightField *result,int size){
 for(const auto& lamp:lamps){
  V q=lamp.p-p;
  float r2=q.dot(q);
  if(r2>100.f||r2<.003f|| (size==1&&q.dot(*normals)<=0))continue;
  float r=sqrtf(r2), t=r-.45f;
  V wi=q*(1/r);
  if(t>0 && trace(p,wi,t,true)>=0) continue;
  float edge=max(0.f,1-r2*r2*.0001f);
  float power=lamp.power*edge*edge/(pi*(.55f+r2));
  for(int j=0;j<size;j++)result[j].lamp+=power*max(0.f,wi.dot(normals[j]));
 }
}
// First escape is sky visibility, never counted as a second sun. For a
// secondary hit, explicitly sample the small lights through the scene BVH.
V transport(V p,V dir,bool&open,float &sun){
 V gain{1,1,1},value;
 for(int i=0;i<=bounces;i++){
  float distance=110;
  int hit=trace(p,dir,distance);
  if(hit<0){
   if(i==0)open=true;
   else value=value+gain*(dir.y<0?V{.026f,.048f,.061f}:V{.13f,.18f,.29f});
   break;
  }
  const auto &tri=triangles[hit];
  if(tri.fire){if(i)value=value+gain*tri.rho*.8f; break;}
  if(i==bounces)break;
  V n=normal(tri); if(n.dot(dir)>0)n=n*(-1);
  p=p+dir*distance+n*.009f;
  gain=gain*tri.rho;
  if(max({gain.x,gain.y,gain.z})<.004f)break;
  const float cosine=n.dot(afternoon);
  float limit=110;
  if(cosine>0 && trace(p,afternoon,limit,true)<0)
    sun+=gain.dot({.2126f,.7152f,.0722f})*cosine/pi;
  LightField light;
  localLight(p,&n,&light,1);
  value=value+gain*amber*light.lamp;
  dir=(n+sphere()).unit();
 }
 return value;
}
void integrate(Surface surf,int index,LightField* field,bool volume=false){
 state=(index+7u)*2654435761u;
 V n=surf.n,p=surf.p+n*.014f;
 localLight(p,volume?axes:&n,field,volume?6:1);
 V u=(fabsf(n.y)>.85f?V{1,0,0}:V{0,1,0}).cross(n).unit(), v=n.cross(u);
 int samples=volume?4*spp:spp;
 const float rotation=rnd()*2*pi;
 for(int i=0;i<samples;i++){
  float s=(i+.5f)/samples, a=rotation+2.39996323f*i;
  float z=volume?2*s-1:sqrtf(1-s);
  float radius=sqrtf(max(0.f,1-z*z));
  V dir=u*(radius*cosf(a))+v*(radius*sinf(a))+n*z;
  bool open=false;
  float sun=0;
  V light=transport(p,dir,open,sun);
  if(!volume)field->add(1.f/samples,dir,open,light,sun);
  else for(int j=0;j<6;j++)field[j].add(4.f/samples*max(0.f,axes[j].dot(dir)),dir,open,light,sun);
 }
}
int bake(vector<Surface> &faces,int W,int H){
 if(W!=512||H!=512)throw runtime_error("invalid atlas dimensions");
 int len=W*H;
 vector<Pixel> sky(len*2),bounce(len*2),air(count*12);
 int used=0,deck=0;
 for(auto &f:faces)used+=f.set;
 // The round island caps share world coordinates and cannot use box charts.
 // Find the real deck below y=+1 cm, rejecting the sea and buried foundations.
 faces.resize(len*2);
 #pragma omp parallel for schedule(dynamic,64) reduction(+:deck)
 for(int i=0;i<len;i++){
  V p{(i%W+.5f)*.125f-32,.01f,(i/W+.5f)*.125f-38};
  float distance=.085f;
  int hit=trace(p,{0,-1,0},distance);
  if(hit<0||normal(triangles[hit]).y<.96f)continue;
  p.y-=distance;
  faces[len+i]={p,{0,1,0},true};
  deck++;
 }
 cerr<<used<<" charts, "<<deck<<" deck samples, "<<spp<<" paths, "<<bounces<<" bounces\n";
 #pragma omp parallel for schedule(dynamic,32)
 for(int i=0;i<len*2;i++)if(faces[i].set){
  LightField f;integrate(faces[i],i,&f);
  sky[i]=primary(f,faces[i].n);bounce[i]=secondary(f);
 }
 for(int i=0;i<len*2;i++)if(!faces[i].set){
  int x=i%W,y=i/W,dist=999;
  int x0=i<len?x/8*8:max(0,x-2),x1=i<len?x0+8:min(W,x+3);
  int y0=i<len?y/8*8:max(H,y-2),y1=i<len?y0+8:min(2*H,y+3);
  for(int j=y0;j<y1;j++)for(int k=x0;k<x1;k++){
   int d=(j-y)*(j-y)+(k-x)*(k-x),m=j*W+k;
   if(faces[m].set&&d<dist){sky[i]=sky[m];bounce[i]=bounce[m];dist=d;}
  }
 }
 cerr<<"Tracing "<<count<<" six-direction probes\n";
 #pragma omp parallel for schedule(dynamic,8)
 for(int i=0;i<count;i++){
  V p{float(i%nx-15)*2,.23f+2.f*(i/nx%ny),float(i/(nx*ny)-19)*2};
  LightField f[6]{};
  integrate({p,{0,1,0},true},i+2*len,f,true);
  for(int j=0;j<6;j++){
   auto px=secondary(f[j]);
   // Two 3D pages per axis. Odd pages store visibility and direct lamp.
   air.at(i+2*j*count)=px;
   air.at(i+(2*j+1)*count)=primary(f[j],axes[j]);
  }
 }
 output("direct",sky);output("indirect",bounce);output("probes",air);
 ofstream meta("public/lighting/meta.json");
 meta<<"{\"version\":3,\"sunHour\":16.5,\"width\":"<<W<<",\"height\":"<<H*2<<",\"spp\":"<<spp<<",\"bounces\":"<<bounces
     <<",\"triangles\":"<<triangles.size()<<",\"lamps\":"<<lamps.size()<<",\"samples\":"<<used<<",\"deck\":"<<deck
     <<",\"grid\":[31,11,33],\"lobes\":6}\n";
 return !meta;
}
}
