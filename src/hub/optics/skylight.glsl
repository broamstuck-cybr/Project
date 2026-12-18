// Intersect a low bank and a high, wind-stretched layer. This same radiance
// is evaluated by the live camera, the planar mirror and the environment cube.
vec3 d = normalize(wp-cameraPosition);
vec3 sun = normalize(vec3(solar.xy,-1.));
vec3 moon = normalize(vec3(solar.zw,-1.));
float h = max(.001,d.y+.017);
float sunAngle = length(d-sun);
float moonAngle = length(d-moon);
float overcast = smoothstep(.53,1.26,cloudCover);
float dusk = periods.z;
float blue = (1.-day)*(1.-night);
float glow = pow(max(0.,dot(normalize(sun.xz),d.xz)),6.);
float forward = pow(max(dot(d,sun),0.),11.);
float air = exp(-(5.6+4.5*blue)*h);
vec3 horizon = mix(vec3(.96,.40,.235),vec3(1.17,1.08,.91),day);
horizon = mix(horizon,vec3(.89,.49,.51),periods.x*.38);
horizon = mix(horizon,vec3(.069,.108,.209),night);
horizon = mix(horizon,vec3(1.06,.48,.22),max(0.,weatherWarmth)*.58*(1.-night));
horizon = mix(horizon,vec3(.42,.52,.66),max(0.,-weatherWarmth)*.42);
vec3 zenith = mix(vec3(.008,.032,.155),vec3(.047,.149,.292),day);
zenith = mix(zenith,vec3(.004,.009,.041),night);
vec3 col = mix(zenith,horizon,air);
col += (1.-night) * vec3(.88,.423,.147) * glow * exp(-7.*h) * (1.+max(0.,weatherWarmth)*.85);
col += blue * vec3(.28,.049,.079) * exp(-pow(abs(h-.11)*11.,2.));
col += (1.-night) * vec3(.68,.416,.24) * forward * (.059+.65*day);
col += (1.-night) * vec3(.41,.144,.083) * periods.x * air;

// Dark gaps high over the gateway. Limit the orange rim to edges lit from
// behind, with a second depth sample reaching further towards the sun.
float envelope = smoothstep(.025,.106,h) * (1.-smoothstep(.55,1.02,h));
float rim = 0.;
if(envelope>0.){
  vec2 lightDir=normalize(mix(sun.xz,moon.xz,night));
  vec2 st = d.xz/(h+.056)*vec2(1.04,1.31)+vec2(.003,-.002)*tm;
  float humidity=(cloudCover-.48)*.50;
  vec2 curl=vec2(clouds(st*1.32+.75),clouds(st*1.6+2.67));
  st+=.235*curl;
  float n=clouds(st)+.122*noise(st*2.3)+humidity+.042*clouds(st*16.);
  float sheet=smoothstep(.57,.746,n);
  float veil=clouds(st*vec2(.53,1.26)+vec2(.23,-.34)+tm*.001);
  float cirrus=smoothstep(.54,.76,veil+humidity);
  float nearLight=clouds(st+lightDir*.077)+humidity;
  float farLight=clouds(st+lightDir*.277)+humidity;
  float slope=clamp(5.6*(n-nearLight-.073),-1.,1.);
  float access=clamp(.84-.42*sheet-.26*smoothstep(.43,.75,farLight),.19,.82);
  float scatter=coastalShadow(slope,access,.77,.57);
  float opacity=sheet*envelope;
  float lining=exp(-abs(n-.639)*22.)*max(0.,slope)*exp(-max(0.,farLight-.5)*9.);
  vec3 low=mix(vec3(.027,.034,.108),vec3(.165,.255,.438),day);
  vec3 high=mix(vec3(.264,.132,.204),vec3(.97,.84,.792),day);
  high=mix(high,vec3(1.18,.94,.768),day*glow);
  high=mix(high,vec3(.683,.246,.163),dusk*glow);
  low=mix(low,vec3(.009,.016,.052),night);
  high=mix(high,vec3(.064,.109,.235),night);
  vec3 puff=mix(low,high,.085+.57*scatter+.26*(1.-sheet));
  puff+=mix(vec3(1.,.534,.265),vec3(.324,.58,1.),night)*lining*
        (.07+.56*day+1.72*forward*(1.-night)+.39*night*exp(-3.*moonAngle));
  col=mix(col,high,.225*cirrus*envelope);
  rim=opacity*.936;
  col=mix(col,puff,rim);
  col+=vec3(.55,.338,.16)*forward*(1.-sheet)*(.16+.27*day)*(1.-night);
}

// Two stellar magnitudes in angular space with an analytic subpixel footprint.
vec2 skyUV=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)));
float pixel=max(.0001,length(fwidth(d))*.58);
float starLight=0.;
for(int i=0;i<2;i++){
  float scale=i==0?84.:211.;
  vec2 st=skyUV*scale;
  vec2 cell=floor(st);
  float seed=hash(cell+3.71);
  vec2 local=fract(st)-.20-.60*vec2(hash(cell+9.7),hash(cell-.7));
  float r2=dot(local,local);
  float k=i==0?.068:.081;
  float aa=k*k+pixel*pixel*scale*scale*.36;
  float energy=exp(-r2/aa)*k*k/aa;
  starLight+=smoothstep(.957,1.,seed)*energy*(i==0?2.9:1.1)*(.82+.18*sin(seed*932.+tm*1.32));
}
col+=vec3(.76,.865,1.)*starLight*(1.-day*.72)*(1.+weatherGlow*.9)*smoothstep(.11,.32,h)*(1.-rim);
col+=night*vec3(.61,.78,1.)*(.54*exp(-moonAngle*7.)+2.4*(1.-smoothstep(.022,.024,moonAngle)))*(1.-rim*.86);
vec3 disc=mix(vec3(1.34,.584,.211),vec3(1.21,1.045,.962),skyTone.x);
float discEnergy=.32*exp(-sunAngle*5.)+1.26*exp(-sunAngle*19.)+6.5*(1.-smoothstep(.018,.021,sunAngle));
float sunVeil=exp(-sunAngle*3.45)*(.31+day*1.39);
col+=(1.-night)*(1.-.82*rim)*(disc*discEnergy*2.25+vec3(1.07,.84,.52)*sunVeil);
col+=vec3(.54,.44,.28)*air*day*(1.-.8*rim);
if(overcast>0.)col=mix(col,vec3(.27,.36,.52)*(.08+.54*day+.23*(1.-night))*(.39+.69*rim+.29*clouds(d.xz*9.)),overcast*.83);
col+=vec3(.43,.58,.96)*flash*(.35+rim);
gl_FragColor=vec4(col,1.);
