"""Build the two portable skinned Sanctuary characters. Y is up in the model tables."""
import bpy, math, random
from mathutils import Vector
from math import sin, cos, pi
from pathlib import Path
out=Path(__file__).resolve().parents[2]/'src/hub/kit'
def xyz(p): return (p[0],-p[2],p[1])
def build(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(13)
    arm=bpy.data.armatures.new('Skeleton')
    rig=bpy.data.objects.new('Roxie' if f else 'Gus',arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,a,b,parent=None):
        b1=arm.edit_bones.new(name)
        b1.head,b1.tail=xyz(a),xyz(b)
        if parent:b1.parent=arm.edit_bones[parent]
    bone('Root',(0,0,0),(0,.25,0))
    bone('Hips',(0,.898,0),(0,1.033,0),'Root')
    bone('Spine',(0,1.033,0),(0,1.39,0),'Hips')
    bone('Head',(0,1.39,0),(0,1.67,0),'Spine')
    bone('Eyes',(0,1.54,.102),(0,1.56,.102),'Head')
    for s in (-1,1):
        side='L' if s>0 else 'R'
        def pt(x,y,z=0): return (s*x,y,z)
        bone('Thigh'+side,pt(.09,.893),pt(.104,.48,.015),'Hips')
        bone('Calf'+side,pt(.104,.48,.015),pt(.123,.088),'Thigh'+side)
        bone('Arm'+side,pt(.178,1.334),pt(.247,1.084),'Spine')
        bone('Elbow'+side,pt(.247,1.084),pt(.249,.859,.047),'Arm'+side)
        bone('Ribbon'+side,pt(.07,1.31,-.069),pt(.17,.99,-.14),'Spine')
        bone('Silk'+side,pt(.17,.99,-.14),pt(.238,.566,-.22),'Ribbon'+side)
        bone('Lock'+side,pt(.101,1.605),pt(.117,1.42),'Head')
    bpy.ops.object.mode_set(mode='OBJECT')
    skin='f3c7ac' if f else 'd19e83'
    ink='21192f';iris='187da8' if f else '1c848b'
    hair='efb656' if f else '202539'
    dark='bc7439' if f else '101421'
    shine='ffe29b' if f else '354058'
    white='e0e6ef';navy='17274c';gold='eeb956';azure='35cff7';steel='425170';red='af1535'
    vert=[];faces=[];ids=[];groups={};colors=[]
    def vertex(p,b):
        idx=len(vert);vert.append(xyz(p));groups.setdefault(b,[]).append(idx);return idx
    def loft(b,c,rows,n=16,span=(-pi,pi),caps=True):
        if c not in colors:colors.append(c)
        start=len(vert)
        for j,(y,w,d,*offset) in enumerate(rows):
            x,z=(offset+[0,0])[:2]
            for i in range(n+1):
                a=span[0]+(span[1]-span[0])*i/n
                k=vertex((x+w*sin(a),y,z+d*cos(a)),b)
                if j*i:faces.append((k-n-2,k-n-1,k,k-1));ids.append(colors.index(c))
        if caps and span==(-pi,pi):
            faces.append(tuple(range(start+n-1,start-1,-1)));ids.append(colors.index(c))
            faces.append(tuple(range(len(vert)-n-1,len(vert)-1)));ids.append(colors.index(c))
    def orb(b,c,x,y,z,w,h,d,n=14):
        loft(b,c,[(y-h*cos(j*pi/10),w*max(.001,sin(j*pi/10)),d*max(.001,sin(j*pi/10)),x,z) for j in range(11)],n)
    def line(b,c,points,r=.004,n=6):
        start=len(vert)
        if c not in colors:colors.append(c)
        for j,p in enumerate(points):
            tangent=(Vector(points[min(j+1,len(points)-1)])-Vector(points[max(0,j-1)])).normalized()
            side=tangent.cross(Vector((0,0,1)))
            if side.length<.01:side=tangent.cross(Vector((1,0,0)))
            side.normalize();other=tangent.cross(side)
            for i in range(n+1):
                a=i*2*pi/n
                k=vertex(Vector(p)+(side*cos(a)+other*sin(a))*r,b)
                if j*i:faces.append((k-n-2,k-n-1,k,k-1));ids.append(colors.index(c))
    def band(b,c,x,y,z,w,d,h):loft(b,c,[(y-h/2,w,d,x,z),(y+h/2,w,d,x,z)])
    H='Head';S='Spine';P='Hips'
    loft(H,skin,[(1.396,.05,.051),(1.48,.058,.054),(1.503,.066,.063)])
    loft(H,skin,[(1.428,.021,.029,0,.064),(1.445,.055,.068,0,.036),(1.481,.091,.092,0,.019),(1.515,.108,.104,0,.009),(1.558,.115,.111,0,.004),(1.608,.116,.115),(1.668,.097,.092),(1.695,.032,.031)],32)
    loft(H,skin,[(1.486,.011,.009,0,.108),(1.497,.012,.013,0,.112),(1.54,.009,.004,0,.108)],10)
    line(H,'a05353',[(-.024,1.47,.108),(0,1.465,.112),(.024,1.47,.108)],.00195)
    orb(H,dark,0,1.596,-.034,.132,.138,.124,26)
    orb(H,hair,0,1.658,-.017,.133,.093,.13,26)
    orb(H,hair,0,1.742,-.101,.079,.068,.071)
    band(H,gold,0,1.71,-.085,.056,.063,.022)
    if not f:
        loft(H,hair,[(1.265,.004,.005,.04,-.215),(1.395,.043,.047,.03,-.18),(1.535,.061,.06,0,-.188),(1.69,.063,.054,0,-.169),(1.76,.033,.029,0,-.12)])
    for s in [-1,1]:
        side='L' if s>0 else 'R'
        x=s*.047
        orb(H,skin,s*.109,1.508,0,.019,.034,.017)
        eye='Eyes'
        orb(eye,white,x,1.54,.104,.032,.018 if f else .014,.009)
        orb(eye,iris,x,1.541,.112,.014,.018 if f else .014,.004)
        orb(eye,ink,x,1.544,.115,.008,.013,.002)
        orb(eye,white,x-.004,1.55,.118,.004,.004,.003,8)
        line(eye,ink,[(s*.019,1.545,.113),(s*.036,1.558,.114),(s*.059,1.56,.11),(s*.077,1.555,.095),(s*.092,1.562,.086)],.0039)
        line(H,dark,[(s*.027,1.575,.116),(s*.06,1.584,.108),(s*.084,1.579,.088)],.0038)
        orb(H,gold,s*.108,1.479,.021,.007,.023,.008)
        # Locked roots with tapered, swaying tips.
        for j in range(18):
            a=j*.126+1.02
            x,z=s*.128*sin(a),.137*cos(a)-.018
            t=1.386+random.random()*.101 if f else 1.45+random.random()*.086
            loft('Lock'+side,random.choice([hair,dark,hair,shine]),[(t,.002,.002,x*.94,z+.016),(t+.042,.019,.022,x*1.06,z+.01),(1.562,.027,.023,x,z),(1.655,.031,.031,x*.93,z-.018),(1.719,.017,.02,x*.49,z*.46)],8)
        if f:
            orb(H,white,.091*s,1.741,-.087,.061,.033,.054)
            line(H,navy,[(.057*s,1.741,-.04),(.112*s,1.736,-.035),(.131*s,1.736,-.061)],.004)
            line(H,gold,[(.102*s,1.627,.087),(.091*s,1.601,.111)],.004)
            line(H,white,[(.087*s,1.622,.104),(.111*s,1.605,.098)],.004)
            loft(H,white,[(1.528,.004,.01,.151*s,-.062),(1.602,.021,.03,.138*s,-.103),(1.75,.038,.026,.064*s,-.085)])
    for j in range(-5,6):
        x=j*.018
        t=1.569+.014*sin(j*1.13)+random.random()*.035
        z=.132-.041*(j/5)**2
        loft(H,random.choice([hair,hair,shine]),[(t,.001,.001,x+(.028 if j>0 else -.019),z),(t+.049,.02,.012,x+.005,z+.008),(1.675,.027,.021,x-.01,z-.019),(1.726,.021,.017,x*.68,.052),(1.745,.012,.008,x*.38,.013)],10)
    if f:
        loft(S,skin,[(.93,.128,.082),(.986,.117,.076),(1.064,.091,.071),(1.19,.116,.083),(1.34,.15,.084),(1.417,.045,.048)])
        loft(S,white,[(1.124,.116,.086),(1.194,.136,.115,0,.022),(1.244,.145,.114,0,.022),(1.294,.14,.103,0,.011),(1.359,.124,.073)])
        band(S,navy,0,1.138,0,.12,.094,.037)
        band(S,gold,0,1.127,0,.123,.096,.008)
        for s in (-1,1):
            line(S,navy,[(.12*s,1.35,.065),(.066*s,1.277,.123),(0,1.248,.141)],.013)
            line(S,gold,[(.12*s,1.35,.078),(.066*s,1.277,.138),(0,1.248,.153)],.003)
            line(S,navy,[(.066*s,1.391,.062),(.115*s,1.337,.109),(.137*s,1.251,.116),(.128*s,1.126,.101),(.143*s,1.089,.095)],.018)
            line(S,gold,[(.066*s,1.391,.079),(.115*s,1.337,.128),(.137*s,1.251,.135),(.128*s,1.126,.119),(.143*s,1.089,.113)],.0045)
            line(S,navy,[(.062*s,1.393,.039),(.19*s,1.356,.047),(.235*s,1.288,.054)],.018)
            line(S,gold,[(.062*s,1.399,.05),(.19*s,1.368,.059),(.235*s,1.288,.069)],.005)
            line(S,'3892ce',[(0,1.224,.142),(.077*s,1.206,.12),(.095*s,1.174,.089)],.007)
        band(H,navy,0,1.403,0,.061,.059,.016)
        orb(S,gold,0,1.243,.149,.023,.027,.008)
        orb(S,azure,0,1.244,.156,.017,.021,.005)
        loft(S,white,[(1.082,.169,.124),(1.128,.166,.119),(1.266,.183,.134),(1.351,.205,.119),(1.407,.088,.084)],24,(.849,2*pi-.849))
    else:
        loft(S,'222536',[(.94,.145,.101),(1.063,.126,.103),(1.264,.183,.126),(1.349,.211,.104),(1.413,.093,.069)])
        for j in range(4):
            y=1.042+.077*j
            loft(S,steel,[(y,.135+j*.012,.115),(y+.043,.144+j*.016,.123),(y+.096,.155+j*.017,.131)],12)
            band(S,'79849b',0,y+.046,0,.149+j*.016,.126,.008)
        line(S,'492f2a',[(-.132,1.07,.073),(.017,1.208,.15),(.157,1.36,.063)],.023)
        for j in range(4):band(S,red,.018*sin(j),1.349+.028*j,.015,.176-.016*j,.13-j*.009,.046)
    loft(P,navy if f else ink,[(.82,.152,.108),(.894,.165,.111),(.962,.136,.093),(1.009,.113,.082)])
    for y,c,h in [(.963,ink,.051),(.99,gold,.008),(.936,gold,.008)]:band(P,c,0,y,0,.147,.102,h)
    orb(P,gold,0,.963,.107,.038,.028,.01)
    for s in [-1,1]:
        side='L' if s>0 else 'R'
        l='Thigh'+side;r='Calf'+side;a='Arm'+side;e='Elbow'+side
        def leg(b,c,table):loft(b,c,[(y,w,d,s*x,z) for y,w,d,x,z in table])
        leg(l,skin if f else ink,[(.455,.052,.053,.105,.008),(.51,.055,.062,.102,.008),(.669,.072,.077,.092,0),(.791,.082,.091,.088,0),(.892,.08,.089,.083,0)])
        leg(l,navy if f else '302930',[(.756 if f else .56,.086,.095,.088,0),(.841,.089,.103,.085,0),(.925,.075,.083,.079,0)])
        band(l,gold if f else BROWN,s*.087,.792,0,.089,.099,.012)
        for y in [.708,.734]:band(l,ink,s*.095,y,0,.081,.089,.016)
        boot=white if f else steel
        leg(l,boot,[(.453,.058,.069,.104,.012),(.515,.061,.073,.102,.012),(.638,.075,.078,.096,0)])
        band(l,navy,s*.096,.633,0,.077,.082,.045);band(l,gold,s*.096,.656,0,.078,.084,.009)
        leg(r,boot,[(.084,.045,.053,.124,0),(.151,.042,.05,.124,0),(.328,.061,.07,.111,-.011),(.442,.051,.054,.104,.009),(.491,.059,.064,.104,.011)])
        leg(r,navy if f else ink,[(.01,.056,.113,.126,.043),(.052,.058,.117,.126,.044),(.085,.045,.076,.126,.02),(.145,.042,.051,.124,0)])
        band(r,gold if f else '55515a',s*.126,.021,.046,.058,.116,.016)
        band(r,navy,s*.122,.155,0,.046,.058,.03)
        line(r,gold if f else DULL,[(.123*s,.17,.052),(.111*s,.36,.059),(.104*s,.469,.081)],.0035)
        leg(a,white if f else ink,[(1.048,.049,.052,.246,0),(1.158,.067,.064,.231,0),(1.266,.076,.081,.21,0),(1.342,.072,.076,.179,0),(1.37,.035,.051,.165,0)])
        band(a,navy,.23*s,1.168,0,.071,.073,.049)
        band(a,gold,.23*s,1.187,0,.073,.075,.011)
        if not f and s<0:
            for j in range(3):
                band(a,steel,-.226,1.239+j*.046,0,.093+j*.008,.093+j*.008,.062)
                band(a,gold,-.226,1.232+j*.046,0,.094+j*.008,.094+j*.008,.009)
            orb(a,steel,-.22,1.344,0,.106,.075,.114)
        leg(e,white if f else steel,[(.87,.036,.036,.25,.04),(.962,.056,.052,.25,.022),(1.053,.059,.056,.248,.003),(1.094,.048,.051,.246,0)])
        band(e,navy if f else ink,.25*s,.89,.04,.044,.048,.059)
        band(e,gold,.25*s,.916,.04,.046,.049,.009)
        orb(e,navy if f else ink,s*.25,.828,.051,.034,.062,.042)
        for j in range(4):orb(e,skin if f else ink,.25*s,.776+.004*j,.025+j*.018,.012,.026,.01,7)
        ribbon=white if f else red
        leg('Ribbon'+side,ribbon,[(.98,.037,.009,.17,-.16),(1.16,.04,.009,.14,-.139),(1.341,.057,.016,.082,-.106)])
        leg('Silk'+side,'74c9e9' if f else red,[(.45 if s<0 else .55,.004,.004,.301,-.305),(.689,.042,.008,.23,-.21),(.81,.036,.009,.21,-.196),(.984,.037,.01,.17,-.16)])
        # Embroidered seams and shaped rear yoke follow the shoulder blades.
        if f:
            line(S,navy,[(0,1.195,-.138),(.105*s,1.278,-.116),(.17*s,1.33,-.075),(.198*s,1.349,-.017)],.011)
            line(S,gold,[(0,1.211,-.143),(.102*s,1.29,-.121),(.169*s,1.342,-.074)],.004)
            line(S,gold,[(0,1.169,-.137),(.049*s,1.255,-.142),(0,1.352,-.126)],.005)
            line(S,navy,[(.053*s,1.409,-.071),(.109*s,1.362,-.089),(.123*s,1.29,-.113)],.007)
            line(S,navy,[(0,1.101,-.129),(.106*s,1.101,-.104),(.169*s,1.101,-.03)],.01)
            line(a,gold,[(.211*s,1.346,-.045),(.276*s,1.26,-.05),(.29*s,1.19,-.048)],.006)
            line(a,navy,[(.211*s,1.332,-.054),(.268*s,1.25,-.061),(.282*s,1.19,-.055)],.008)
            line(H,gold,[(.06*s,1.741,-.16),(.128*s,1.714,-.119),(.153*s,1.596,-.112)],.004)
            line('Ribbon'+side,gold,[(.07*s,1.34,-.139),(.165*s,1.16,-.155),(.197*s,.985,-.173)],.004)
            line('Silk'+side,white,[(.197*s,.985,-.173),(.246*s,.81,-.205),(.264*s,.683,-.216),(.303*s,.559,-.303)],.004)
            line(r,navy,[(.163*s,.154,-.035),(.17*s,.33,-.043),(.132*s,.48,-.049)],.008)
        else:
            # Tapered split coat, baldric and raised armour chevrons.
            loft(P,'202539',[(.38,.101,.024,.16*s,-.146),(.512,.112,.026,.147*s,-.138),(.718,.095,.034,.131*s,-.112),(.935,.082,.04,.093*s,-.089)],12)
            line(P,gold,[(.218*s,.389,-.161),(.223*s,.583,-.15),(.202*s,.766,-.139),(.153*s,.916,-.109)],.005)
            line(S,gold,[(0,1.144,-.14),(.086*s,1.235,-.126),(.16*s,1.288,-.088)],.006)
            line(S,ink,[(0,1.175,-.14),(.06*s,1.237,-.14),(0,1.321,-.139)],.011)
            line(S,gold,[(0,1.181,-.156),(.041*s,1.239,-.154),(0,1.291,-.155)],.004)
            line('Ribbon'+side,'d84944',[(.045*s,1.341,-.138),(.123*s,1.16,-.15),(.147*s,.98,-.176)],.006)
            line('Silk'+side,'d84944',[(.147*s,.98,-.176),(.188*s,.81,-.206),(.199*s,.689,-.219),(.293*s,.561,-.30)],.0045)
            line(a,red,[(.214*s,1.35,-.045),(.275*s,1.26,-.049),(.29*s,1.19,-.042)],.006)
            for j in range(6):
                x=s*(j+.3)/6
                line(H,shine if j==1 else dark,[(x*.02,1.744,-.172),(x*.04,1.658,-.219+.019*x*x),(x*.046,1.54,-.248+.017*x*x),(.03+x*.035,1.391,-.224+.018*x*x),(.04,1.269,-.22)],.0027)
        for j in range(3):
            line(l,navy if f else steel,[(.155*s,.539+j*.031,-.033),(.103*s,.502+j*.031,-.06),(.045*s,.539+j*.031,-.036)],.005)
        # Overlap both halves of the articulated sleeve through its full range of motion.
        orb(e,white if f else steel,.246*s,1.071,.007,.053,.049,.053,18)
        for yy,col,radius in [(1.059,navy if f else ink,.064),(1.048,gold,.062),(.959,navy if f else ink,.059)]:
            band(e,col,.248*s,yy,.01 if yy>1 else .024,radius,radius,.015 if col!=gold else .007)
        # Turned-down cuff, a ribbon of satin, raised piping and a four-point brooch.
        if f:
            loft(a,white,[(1.081,.062,.064,.24*s,0),(1.108,.081,.078,.233*s,.007),(1.124,.077,.074,.231*s,0),(1.141,.082,.078,.225*s,.005),(1.172,.062,.064,.218*s,0)],24)
            loft(a,navy,[(1.267,.075,.081,.212*s,0),(1.293,.078,.081,.201*s,0),(1.353,.068,.072,.175*s,0),(1.38,.029,.037,.156*s,0)],24)
            band(a,gold,.21*s,1.277,0,.079,.084,.009)
            line(a,gold,[(.163*s,1.372,.029),(.217*s,1.336,.082),(.221*s,1.286,.081)],.005)
            line(a,gold,[(.167*s,1.317,.083),(.22*s,1.326,.085),(.258*s,1.324,.048)],.004)
            orb(a,azure,.219*s,1.325,.085,.009,.014,.008,10)
            # Embroidered front edges, raised braid and sailor collar.
            line(S,navy,[(.082*s,1.393,.065),(.173*s,1.318,.093),(.144*s,1.242,.114),(.13*s,1.124,.104),(.16*s,1.091,.075)],.012)
            line(S,gold,[(.079*s,1.394,.08),(.17*s,1.318,.108),(.144*s,1.238,.128),(.13*s,1.124,.116),(.159*s,1.091,.086)],.003)
            for i in range(3):
                line(S,navy if i!=1 else gold,[(.121*s,1.125+.019*i,.09),(.161*s,1.125+.019*i,.031),(.159*s,1.125+.019*i,-.051)],.005)
            line(S,navy,[(.084*s,1.233,.127),(.048*s,1.204,.136),(0,1.174,.139)],.004)
            line(S,gold,[(0,1.153,.116),(.056*s,1.184,.128),(.085*s,1.206,.121)],.003)
            orb(S,gold,.012*s,1.254,.158,.014,.013,.006,10)
            line(S,gold,[(.026*s,1.248,.159),(0,1.219,.159)],.0035)
            line(P,gold,[(.138*s,.945,.05),(.058*s,.851,.104),(.017*s,.821,.109)],.005)
            band(l,navy,.092*s,.696,0,.082,.099,.023)
            orb(l,gold,.121*s,.701,.092,.014,.017,.005,10)
            line(l,navy,[(.173*s,.626,.019),(.133*s,.61,.076),(.1*s,.532,.086),(.05*s,.622,.065)],.01)
            line(l,gold,[(.171*s,.613,.033),(.137*s,.595,.076),(.1*s,.529,.091),(.055*s,.604,.071)],.004)
            orb(l,azure,.104*s,.579,.087,.009,.021,.005,12)
            line(r,navy,[(.067*s,.379,.032),(.116*s,.248,.06),(.164*s,.394,.036)],.012)
            line(r,gold,[(.072*s,.366,.042),(.116*s,.232,.067),(.164*s,.394,.051)],.004)
            line(r,gold,[(.071*s,.053,.045),(.095*s,.065,.121),(.126*s,.059,.157),(.157*s,.065,.124),(.182*s,.053,.05)],.0035)
            # Fine flyaways with a darker rim beneath a narrow reflected line.
            for i in range(8):
                x=.046+.012*i
                line('Lock'+side,shine if i%3==0 else hair,[(s*x*.41,1.735,.045),(s*x,1.661,.117-.046*i/8),(s*(.085+.008*i),1.585,.115-.062*i/8),(s*(.113+.005*i),1.474-.009*i,.053-.008*i)],.0018+i*.00018)
            line(H,navy,[(.017*s,1.74,-.142),(.1*s,1.781,-.12),(.147*s,1.766,-.12),(.076*s,1.732,-.131)],.005)
            orb(H,azure,.116*s,1.48,.046,.008,.015,.009,10)
            # Split tails of starlight silk outside the silhouette.
            leg('Silk'+side,'90cee9',[(.349,.003,.003,.363,-.279),(.539,.051,.009,.311,-.293),(.684,.059,.009,.239,-.238),(.829,.042,.007,.22,-.19),(.964,.019,.007,.162,-.164)])
            line('Silk'+side,gold,[(s*.364,.361,-.276),(s*.362,.539,-.289),(s*.297,.684,-.231),(s*.254,.83,-.181),(s*.176,.959,-.159)],.0035)
        else:
            for i in range(3):
                line(S,gold if i==2 else DULL,[(.163*s,1.291-i*.07,.069),(.096*s,1.262-i*.07,.127),(0,1.209-i*.07,.141)],.004)
            for i in range(3):
                band(e,gold if i==2 else ink,.248*s,.938+i*.033,.026-i*.006,.059,.062,.008)
    orb(S,gold,0,1.25,-.145,.023,.041,.011)
    orb(S,azure,0,1.25,-.155,.013,.026,.006)
    mesh=bpy.data.meshes.new('Couture')
    mesh.from_pydata(vert,[],faces)
    obj=bpy.data.objects.new('Couture',mesh)
    bpy.context.collection.objects.link(obj)
    for c in colors:
        mat=bpy.data.materials.new('Rune' if c==azure else c)
        mat.use_nodes=True;node=mat.node_tree.nodes.get('Principled BSDF')
        node.inputs['Base Color'].default_value=tuple((int(c[j:j+2],16)/255)**2.2 for j in (0,2,4))+(1.,)
        node.inputs['Roughness'].default_value=.32 if c in (steel,gold) else .68
        node.inputs['Metallic'].default_value=.75 if c in (steel,gold) else 0
        mesh.materials.append(mat)
    for poly,i in zip(mesh.polygons,ids):poly.material_index=i;poly.use_smooth=True
    for name,vertices in groups.items():obj.vertex_groups.new(name=name).add(vertices,1,'REPLACE')
    obj.parent=rig
    obj.modifiers.new('Skin','ARMATURE').object=rig
    bpy.context.view_layer.objects.active=obj;rig.select_set(False);obj.select_set(True)
    mesh.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(island_margin=.002);bpy.ops.object.mode_set(mode='OBJECT')
    mesh.uv_layers.new(name='Lightmap',do_init=True);mesh.uv_layers.active_index=0
    bpy.ops.export_scene.gltf(filepath=str(out/(rig.name+'.glb')),export_format='GLB',export_yup=True,export_skins=True,export_animations=False)
BROWN='42333a';DULL='9d977a'
build(True)
build(False)
