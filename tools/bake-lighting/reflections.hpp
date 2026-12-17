// Four local cubemaps. Store sky-lit material response separately from
// radiance due to small emitters. Empty rays fall back to live sky IBL.
namespace specular {
using namespace sanctuary;
int capture(){
 constexpr int size=96, layer=size*size, count=4*6*layer;
 const V centers[]={{0,1.6f,1},{-11,1.75f,5},{12,1.95f,2},{0,3.3f,-15}};
 vector<Pixel> faces(2*count);
 #pragma omp parallel for schedule(dynamic,128)
 for(int i=0;i<count;i++){
  V origin=centers[i/(6*layer)];
  int face=i/layer%6;
  V natural{},local{}; float occupied=0;
  for(int j=0;j<4;j++){
   float u=2*(i%size+.25f+.5f*(j%2))/size-1,v=2*(i/size%size+.25f+.5f*(j/2))/size-1;
   V rays[]={{1,-v,-u},{-1,-v,u},{u,1,v},{u,-1,-v},{u,-v,1},{-u,-v,-1}};
   V ray=rays[face].unit();float t=56;
   int hit=trace(origin,ray,t);if(hit<0)continue;
   occupied+=.25f;
   const Tri& tri=triangles[hit];
   if(tri.fire){local=local+tri.rho*.77f;continue;}
   V n=normal(tri);if(n.dot(ray)>0)n=n*(-1.f);
   V at=origin+ray*t+n*.018f;
   float shadow=55;
   float key=max(0.f,n.dot(moon));
   if(key>0&&trace(at,moon,shadow,true)>=0)key=0;
   LightField f;
   localLight(at,&n,&f,1);
   local=local+tri.rho*amber*(.25f*f.lamp);
   natural=natural+tri.rho*(.25f*(.235f+.135f*n.y+.61f*key));
  }
  faces[i]={pack(natural.x),pack(natural.y),pack(natural.z),u8(occupied)};
  faces[i+count]={pack(local.x),pack(local.y),pack(local.z),255};
 }
 output("rooms",faces);
 cerr<<"Captured 4 architectural reflection volumes at "<<size<<" px per face\n";
 return 0;
}
}
