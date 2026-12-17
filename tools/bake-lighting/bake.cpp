// Diffuse Monte Carlo transport for the static pass. Build with C++20 and OpenMP.
#include <algorithm>
#include <cmath>
#include <fstream>
#include <iostream>
#include <vector>
#include <cstdint>
#include <stdexcept>
using namespace std;
struct V{
 float x=0,y=0,z=0;
 float operator[](int i)const{return i==0?x:i==1?y:z;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float b)const{return {x*b,y*b,z*b};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return *this*(1/sqrtf(max(1e-19f,dot(*this))));}
};
struct Vertex{V p;float u,v;};
struct Tri{ Vertex a,b,c; V rho;float fire;};
struct Light{V p,c;float power;};
struct Surface{V p,n;bool set=false;};
struct Node {
 V lo{1e9f,1e9f,1e9f},hi{-1e9f,-1e9f,-1e9f};
 int begin=0,end=0,left=-1,right=-1;
 void extend(V a){lo={min(a.x,lo.x),min(a.y,lo.y),min(a.z,lo.z)};hi={max(a.x,hi.x),max(a.y,hi.y),max(a.z,hi.z)};}
 bool hit(V p,V inv,float t)const{
  V a=(lo-p)*inv,b=(hi-p)*inv;
  float near=max({min(a.x,b.x),min(a.y,b.y),min(a.z,b.z),.0001f});
  return near<=min({max(a.x,b.x),max(a.y,b.y),max(a.z,b.z),t});
 }
};
vector<Tri> triangles;
vector<Node> nodes;
vector<Light> lamps;
int build(int b,int e,int depth=0){
 Node n; n.begin=b;n.end=e;
 int id=nodes.size();nodes.emplace_back();
 for(int i=b;i<e;i++){auto&t=triangles[i]; n.extend(t.a.p);n.extend(t.b.p);n.extend(t.c.p);}
 if(e-b>6){
#ifdef HUB
  // Bucket by centroid bounds, not primitive extent. Large island caps and
  // long beams otherwise overlap most children of the median split.
  constexpr int bins=12;
  auto center=[](const Tri&t){return (t.a.p+t.b.p+t.c.p)*(1.f/3);};
  auto area=[](Node q){V s=q.hi-q.lo;return s.x*s.y+s.y*s.z+s.z*s.x;};
  auto extend=[](Node& q, const Node& r){q.extend(r.lo);q.extend(r.hi);};
  Node range;
  for(int i=b;i<e;i++)range.extend(center(triangles[i]));
  int axis=-1,split=0;
  float best=1.e30f;
  for(int k=0;k<3;k++){
   float span=range.hi[k]-range.lo[k];
   if(span<1.e-6f)continue;
   Node cells[bins];int size[bins]={};
   for(int i=b;i<e;i++){
    const auto &t=triangles[i];
    int slot=clamp(int((center(t)[k]-range.lo[k])*bins/span),0,bins-1);
    size[slot]++;cells[slot].extend(t.a.p);cells[slot].extend(t.b.p);cells[slot].extend(t.c.p);
   }
   Node left,right;float costs[bins]={};int l=0,r=0;
   for(int i=0;i<bins-1;i++){
    int j=bins-1-i;
    if(size[i]){extend(left,cells[i]);l+=size[i];}
    if(size[j]){extend(right,cells[j]);r+=size[j];}
    if(l)costs[i]+=area(left)*l;
    if(r)costs[j-1]+=area(right)*r;
   }
   for(int i=0;i<bins-1;i++)if(costs[i]<best){best=costs[i];axis=k;split=i+1;}
  }
  int mid=b;
  if(axis>=0 && depth<52){
   float cut=range.lo[axis]+(range.hi[axis]-range.lo[axis])*split/bins;
   mid=partition(triangles.begin()+b,triangles.begin()+e,[&](const Tri &t){return center(t)[axis]<cut;})-triangles.begin();
  }
  if(mid<=b||mid>=e)mid=(b+e)/2;
#else
  V s=n.hi-n.lo;int k=s.x>s.y&&s.x>s.z?0:s.y>s.z?1:2;
  int mid=(b+e)/2;
  auto center=[k](const Tri&t){return t.a.p[k]+t.b.p[k]+t.c.p[k];};
  nth_element(triangles.begin()+b,triangles.begin()+mid,triangles.begin()+e,[&](auto&a,auto&b){return center(a)<center(b);});
#endif
  n.left=build(b,mid,depth+1);n.right=build(mid,e,depth+1);
 }
 nodes[id]=n;return id;
}
int trace(V p,V d,float &limit,bool any=false){
 int hit=-1,stack[96]={0},top=1;
 V inv{1/(d.x+1e-21f),1/(d.y+1e-21f),1/(d.z+1e-21f)};
 while(top){
  const Node& n=nodes[stack[--top]];
  if(!n.hit(p,inv,limit))continue;
  if(n.left>=0){stack[top++]=n.right;stack[top++]=n.left;continue;}
  for(int i=n.begin;i<n.end;i++){
   const Tri&t=triangles[i]; V a=t.b.p-t.a.p,b=t.c.p-t.a.p,h=d.cross(b),s=p-t.a.p;
   float det=a.dot(h);if(fabsf(det)<1e-9f)continue;
   float r=1/det,u=s.dot(h)*r;if(u<0||u>1)continue;
   V q=s.cross(a);float v=d.dot(q)*r;if(v<0||v+u>1)continue;
   float dist=b.dot(q)*r;if(dist>.001f&&dist<limit){limit=dist;hit=i;if(any)return i;}
  }
 }
 return hit;
}
static thread_local uint32_t state;
float rnd(){state^=state<<13;state^=state>>17;state^=state<<5;return float(state>>8)/16777216.f;}
V sphere(){
 float y=rnd()*2-1, r=sqrtf(1-y*y),a=rnd()*6.283185f;
 return {r*cosf(a),y,r*sinf(a)};
}
V normal(const Tri&t){return (t.b.p-t.a.p).cross(t.c.p-t.a.p).unit();}
const V moon=V{.4f,.364f,-.9165f}.unit();
V direct(V p,V n,bool volume){
 float cosL=volume?.25f:max(0.f,n.dot(moon)),l=100;
 return cosL>0&&trace(p,moon,l,true)<0?V{.59f,.88f,1.42f}*cosL:V{};
}
int spp=32,bounces=3;
void path(Surface surf,int id,V&sky,V&bounce,bool volume=false){
 state=(id+1u)*2654435761u;
 V start=surf.p+surf.n*.007f;
 sky=direct(start,surf.n,volume);
 for(int s=0;s<spp;s++){
  V p=start,w{1,1,1},dir=volume?sphere():(sphere()+surf.n).unit();
  for(int depth=0;depth<=bounces;depth++){
   float t=130;
   int k=trace(p,dir,t);
   if(k<0){
    V dome=dir.y<0?V{.012f,.024f,.04f}:V{.072f,.148f,.296f}*(1.25f-dir.y*.55f);
    (depth==0?sky:bounce)=(depth==0?sky:bounce)+w*dome*(1.f/spp);
    break;
   }
   auto& tri=triangles[k];
   if(tri.fire){if(depth>0)bounce=bounce+w*tri.rho*(1.f/spp);break;}
   if(depth==bounces)break;
   V n=normal(tri);if(n.dot(dir)>0)n=n*(-1);
   p=p+dir*t+n*.007f;w=w*tri.rho;
   V L=direct(p,n,false);
   for(const auto&lamp:lamps){
    V q=lamp.p-p;
    float r2=q.dot(q);
    if(r2>64||r2<.01f)continue;
    const V wi=q.unit();float factor=wi.dot(n);
    if(factor>0){
     float maxT=sqrtf(r2)-.42f;
     if(trace(p,wi,maxT,true)<0)L=L+lamp.c*(factor*lamp.power/(3.14159f*(.4f+r2)));
    }
   }
   bounce=bounce+w*L*(1.f/spp);
   dir=(n+sphere()).unit();
  }
 }
}
void save(string name,const vector<V>& pixels){
 ofstream f("public/lighting/"+name+".bin",ios::binary);
 for(V p:pixels){
  _Float16 rgba[4]={(_Float16)p.x,(_Float16)p.y,(_Float16)p.z,1};
  f.write((char*)rgba,sizeof(rgba));
 }
 if(!f)throw runtime_error("write failed");
}
#ifdef HUB
#include "sanctuary.hpp"
#include "reflections.hpp"
#endif
int main(int argc,char**argv){
 for(int i=1;i<argc;i+=2){
  if(i+1==argc)return 2;
  if(string(argv[i])=="--spp")spp=stoi(argv[i+1]);
  else if(string(argv[i])=="--bounces")bounces=stoi(argv[i+1]);else return 2;
 }
 if(spp<1||spp>4096||bounces<1||bounces>12)return 2;
 ifstream f(".cache/pass.bin",ios::binary);
 float header[4]; f.read((char*)header,sizeof(header));if(!f)return 1;
 int W=header[0],H=header[1];triangles.resize(header[2]);lamps.resize(header[3]);
 static_assert(sizeof(Tri)==76);
 f.read((char*)lamps.data(),lamps.size()*sizeof(Light));
 f.read((char*)triangles.data(),triangles.size()*sizeof(Tri));if(!f)return 1;
 build(0,triangles.size());
#ifdef HUB
 if(specular::capture())return 1;
 #endif
 vector<Surface> surfaces(W*H);
 for(const auto&t:triangles){
  if(t.fire)continue;
  auto a=t.a,b=t.b,c=t.c;
  float u=b.u-a.u,v=b.v-a.v,r=c.u-a.u,s=c.v-a.v,det=u*s-v*r;
  if(abs(det)<1e-7f)continue;
  for(int y=min({a.v,b.v,c.v});y<=max({a.v,b.v,c.v});y++)
   for(int x=min({a.u,b.u,c.u});x<=max({a.u,b.u,c.u});x++){
    float dx=x+.5f-a.u,dy=y+.5f-a.v,i=(dx*s-dy*r)/det,j=(dy*u-dx*v)/det;
    if(i>=-.0001f&&j>=-.0001f&&i+j<=1.0001f)surfaces.at(y*W+x)={a.p+(b.p-a.p)*i+(c.p-a.p)*j,normal(t),true};
   }
 }
 #ifdef HUB
 return sanctuary::bake(surfaces,W,H);
 #else
 vector<V> sky(W*H),bounce(W*H),probes(15*7*39);
 int used=0;
 for(auto a:surfaces)used+=a.set;
 cerr<<used<<" surface samples, "<<spp<<" paths per sample, "<<bounces<<" bounces\n";
 #pragma omp parallel for schedule(dynamic,64)
 for(int i=0;i<W*H;i++)if(surfaces[i].set)path(surfaces[i],i,sky[i],bounce[i]);
 // Dilate each chart separately to avoid black borders during bilinear lookup.
 for(int i=0;i<W*H;i++)if(!surfaces[i].set){
  int x=i%W,y=i/W,dist=999;
  for(int j=y/8*8;j<y/8*8+8;j++)for(int k=x/8*8;k<x/8*8+8;k++){
   int d=(j-y)*(j-y)+(k-x)*(k-x),m=j*W+k;
   if(surfaces[m].set&&d<dist){sky[i]=sky[m];bounce[i]=bounce[m];dist=d;}
  }
 }
 #pragma omp parallel for schedule(dynamic)
 for(int i=0;i<(int)probes.size();i++){
  V spare;Surface v{{float(i%15-7),.26f+float(i/15%7),float(i/105-18)}, {},true};
  path(v,i+W*H,spare,probes[i],true);
 }
 save("direct",sky);save("indirect",bounce);save("probes",probes);
 ofstream m("public/lighting/meta.json");
 m<<"{\"width\":"<<W<<",\"height\":"<<H<<",\"spp\":"<<spp<<",\"bounces\":"<<bounces<<",\"triangles\":"<<triangles.size()<<",\"samples\":"<<used<<",\"grid\":[15,7,39]}\n";
 cerr<<"Wrote lightmaps and "<<probes.size()<<" volume probes\n";
 #endif
}
