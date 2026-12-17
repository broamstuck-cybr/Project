// UVs follow the curved throat. Sample the stream in Cartesian space after a
// radius-dependent rotation. Avoid an atan seam in front of the viewer.
vec2 p=coord*2.-1.;
float r=length(p);
float angle=tm*.215+5.7*log(.26+r)+.21*sin(7.3*r-.7*tm);
vec2 arc=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
float banks=clouds(arc*3.1+.27);
vec2 eddy=vec2(banks,clouds(arc*3.74-.4))-.5;
vec2 flow=arc+.117*eddy;
float depth=clouds(flow*4.7+vec2(3.1,.019*tm));
float filaments=clouds(flow*vec2(13.,21.)+banks);
float roll=sin(flow.x*10.+depth*8.+1.3*sin(arc.y*8.2));
float dust=pow(max(0.,noise(flow*83.+tm*.12)),15.);
float density=smoothstep(.36,.81,depth+.25*roll+.19*(filaments-.5));
float rim=exp(-abs(r-.971-.009*roll)*91.);
float line=pow(.5+.5*cos(20.*flow.x+12.*filaments+6.*depth),9.)*density;
float furnace=exp(-r*12.);
vec3 c=mix(vec3(.003,.012,.057),vec3(.016,.17,.33),density);
c+=vec3(.075,.025,.103)*smoothstep(.17,.86,banks)*(1.-density);
c+=vec3(.011,.41,.53)*density*(.18+1.24*filaments);
c+=vec3(.18,.96,1.21)*(line*.43+dust*.63+.92*rim);
c+=vec3(.016,.285,.388)*smoothstep(.86,1.,r);
c+=vec3(.98,2.62,3.71)*furnace;
gl_FragColor=vec4(c,1.);
