"""Run in a fresh Blender process with blender -b -P tools/character/roxie.py.
Source anatomy and face: pixiv HairSample Female (CC0), packed by pack-companions.mjs.
"""

import bpy, bmesh, shutil, sys
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector as V, Matrix

root = Path(__file__).resolve().parents[2]
hero = globals().get("hero", "Roxie")
jade = hero == "Lyra"
bpy.ops.wm.read_factory_settings(use_empty=True)
# The glTF operator requires a .glb suffix for the VRM container.
from tempfile import TemporaryDirectory
with TemporaryDirectory(dir=Path(__file__).parent) as tmp:
    base = Path(tmp) / "Yuna.glb"
    shutil.copyfile(root / "src/hub/kit/Yuna.vrm", base)
    bpy.ops.import_scene.gltf(filepath=str(base))
scene = bpy.context.scene
rig = next(o for o in scene.objects if o.type == "ARMATURE")
face, body, hair = [bpy.data.objects[k] for k in ("Face", "Body", "Hair001")]
for obj in list(scene.objects):
    if obj.type == "MESH" and obj not in (face, body, hair):
        bpy.data.objects.remove(obj, do_unlink=True)
face.data.shape_keys.key_blocks["target_1"].name = "Blink"
for m in face.data.materials:
    m["sanctuarySurface"] = "eye" if "Eye" in m.name else "skin"
    if "Iris" in m.name:
        import numpy as np

        img = next(
            n.image
            for n in m.node_tree.nodes
            if n.type == "TEX_IMAGE" and "EyeIris" in n.image.name
        )
        pix = np.array(img.pixels[:], dtype="f").reshape((-1, 4))
        light = pix[:, :3].max(axis=1) ** 0.71
        pix[:, :3] = np.stack(
            [light**0.73, light**1.16 * 0.81, light**1.4 * 0.35], axis=1
        )
        if jade:
            pix[:, :3] = np.stack([0.18 * light, light**0.78, 0.62 * light], axis=1)
        new = bpy.data.images.new("Jade" if jade else "Honey", *img.size, alpha=True)
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image == img:
                n.image = new
        img = new
        img.pixels.foreach_set(pix.ravel())
        img.pack()
for side in "LR":
    rig.data.bones["J_Adj_" + side + "_FaceEye"].name = "Eye" + side


def mat(name, tag, color, rough=0.42, metal=0):
    m = bpy.data.materials.new(name)
    m["sanctuarySurface"] = tag
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = (*color[:3], 1)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rough
    if len(color) == 4:
        p["Alpha"].default_value = color[3]
        m.surface_render_method = "BLENDED"
    return m


skin = mat("Porcelain", "skin", (1, 0.675, 0.545))
blue = mat("Midnight", "satin", (0.018, 0.032, 0.112))
trim = mat("Lapis", "satin", (0.04, 0.113, 0.32))
gold = mat("Sun filigree", "brass", (0.99, 0.57, 0.166), 0.27, 0.72)
sole = mat("Indigo sandals", "leather", (0.035, 0.021, 0.075))
silk = mat("Seafoam chiffon", "cloth", (0.19, 0.59, 0.93, 0.56))
mist = mat("Ivory chiffon", "cloth", (1, 0.895, 0.69, 0.46))
pearl = mat("Moonlight", "hair", (0.96, 0.858, 0.765))
ash = mat("Pearl shadow", "hair", (0.71, 0.606, 0.603))
if jade:
    blue = mat("Malachite", "satin", (0.009, 0.16, 0.116), 0.31)
    trim = mat("Nacre", "satin", (1, 0.884, 0.681))
    gold = mat("Champagne", "brass", (1, 0.707, 0.29), 0.29, 0.61)
    silk = mat("Lagoon", "cloth", (0.083, 0.694, 0.482, 0.55))
    pearl = mat("Silver", "hair", (0.85, 0.95, 0.92))
    ash = mat("Sage", "hair", (0.39, 0.648, 0.566))
    sole = mat("Jade sandals", "leather", (0.012, 0.072, 0.058))
for i in range(len(hair.data.materials)):
    hair.data.materials[i] = pearl
bm = bmesh.new()
bm.from_mesh(hair.data)
bmesh.ops.delete(
    bm, geom=[f for f in bm.faces if f.material_index == 1], context="FACES"
)
pending = set(bm.verts)
while pending:
    strand = [pending.pop()]
    for vertex in strand:
        for edge in vertex.link_edges:
            other = edge.other_vert(vertex)
            if other in pending:
                pending.remove(other)
                strand.append(other)
    if max(v.co.z for v in strand) > 1.65:
        bmesh.ops.delete(bm, geom=strand, context="VERTS")
for v in bm.verts:
    x, y, z = v.co
    t = min(1, max(0, (abs(x) - 0.101) * 20))
    v.co.x *= 1 - 0.26 * t
    v.co.z -= t * max(0, 1.56 - z) * 0.56
    v.co.y -= t * 0.049
bm.to_mesh(hair.data)
bm.free()
# Tailor the neckline and hem on the weighted surface so the seams deform with the body.
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.delete(
    bm, geom=[f for f in bm.faces if f.material_index == 1], context="FACES"
)


def style(x, y, z):
    # Curved bodice and dipped waist.
    if abs(x) > 0.154:
        return 0
    if 1.08 < z < 1.31:
        return max(0, 1 - abs(z - 1.22) / 0.124) * (0.04 * abs(sin(23 * x)) - 0.024)
    if 0.69 < z < 1.07:
        return 0.032 * min(1, abs(x) * 8) * min(1, (1.07 - z) / 0.1, (z - 0.69) / 0.11)
    return 0


for v in bm.verts:
    v.co.z -= style(*v.co)
for z in [0.802, 0.812, 0.827, 0.971, 0.984, 1.145, 1.155, 1.169, 1.255, 1.266]:
    bmesh.ops.bisect_plane(
        bm,
        geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
        plane_co=(0, 0, z),
        plane_no=(0, 0, 1),
        dist=0.00001,
    )
body.data.materials.clear()
for m in (skin, blue, trim, gold, sole):
    body.data.materials.append(m)
for f in bm.faces:
    x, y, z = f.calc_center_median()
    if f.material_index == 2:
        f.material_index = 4
    elif abs(x) < 0.157 and 0.802 < z < 0.984:
        f.material_index = 3 if z < 0.812 or z > 0.971 else 2 if z < 0.827 else 1
    elif jade and abs(x) < 0.14 and 0.984 <= z <= 1.145:
        f.material_index = 2 if abs(x) < 0.055 + (z - 1.07)**2 * 5 else 1
    elif abs(x) < 0.141 and 1.145 < z < 1.266:
        f.material_index = 3 if z < 1.155 or z > 1.255 else 2 if z < 1.169 else 1
    else:
        f.material_index = 0
    f.smooth = True
for v in bm.verts:
    x, y, z = v.co
    for _ in range(5):
        v.co.z = z + style(x, y, v.co.z)
# Weld UV splits on the untextured throat before rebuilding smooth normals.
bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if 1.28 < v.co.z < 1.415], dist=0.00005)
for edge in bm.edges:
    if all(1.28 < v.co.z < 1.415 for v in edge.verts):
        edge.smooth = True
bm.normal_update()
bm.to_mesh(body.data)
bm.free()
if body.data.has_custom_normals:
    body.data.attributes.remove(body.data.attributes["custom_normal"])
body.data.update()
head = "J_Bip_C_Head"
hips = "J_Bip_C_Hips"
chest = "J_Bip_C_UpperChest"


def bind(o):
    o.parent = rig
    o.modifiers.new("Skin", "ARMATURE").object = rig


bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")


def chain(prefix, pts, parent):
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        bone = rig.data.edit_bones.new(prefix + str(i))
        bone.head = a
        bone.tail = b
        bone.parent = rig.data.edit_bones[parent]
        parent = bone.name


def names(side):
    return (("Hair_Back" if jade else "HairWave_") + side + "_",
            ("Ribbon_" if jade else "Silk_") + side + "_")


for s, side in [(1, "R"), (-1, "L")]:
    locks, tails = names(side)
    chain(locks, [(s*(0.055+0.012*i), -0.09-0.016*i, 1.52-0.11*i) for i in range(6)], head)
    chain(tails, [(s*(0.108+0.048*i), -0.076-0.073*i, 0.973-0.162*i) for i in range(6)], hips)
    for back, a in [("",1.24), ("B",2.5)]:
        chain("Skirt_"+back+side+"_", [
            (s*(0.134+0.075*i)*sin(a), (0.1+0.078*i)*cos(a), 0.975-0.202*i)
            for i in range(5)], hips)
bpy.ops.object.mode_set(mode="OBJECT")


def socket(name, bone, pos):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o["sanctuarySocket"] = name
    o.parent = rig
    o.parent_type = "BONE"
    o.parent_bone = bone
    bpy.context.view_layer.update()
    o.matrix_world = Matrix.Translation(pos)


if jade:
    socket("quiver", chest, (-0.07, -0.109, 1.24))
else:
    socket("grip", "J_Bip_R_Hand", (0.589, 0.018, 1.273))
    socket("quiver", chest, (-0.07, -0.109, 1.24))
    socket("sheath", hips, (-0.148, -0.05, 0.956))
verts = []
faces = []
materials = []
indices = []
weights = []


def surface(rows, m, bone, loop=True):
    if m not in materials:
        materials.append(m)
    n = len(rows[0])
    for i, row in enumerate(rows):
        k = len(verts)
        verts.extend(row)
        weights.extend([bone(i / (len(rows) - 1)) if callable(bone) else {bone: 1}] * n)
        if i:
            for j in range(n if loop else n - 1):
                a = k + j
                b = k + (j + 1) % n
                faces.append((a - n, b - n, b, a))
                indices.append(materials.index(m))


def cable(path, r, bone, m=gold, n=4):
    if isinstance(bone, str) and bone != head and "UpperLeg" not in bone:
        fitted = []
        for p in path:
            found, q, normal, _ = body.closest_point_on_mesh(V(p))
            fitted.append(
                q + normal * r * 0.62 if found and (V(p) - q).length < 0.026 else p
            )
        path = fitted
    rows = []
    for i, p in enumerate(path):
        d = (V(path[min(i + 1, len(path) - 1)]) - V(path[max(0, i - 1)])).normalized()
        if not i:
            u = d.orthogonal()
        v = d.cross(u).normalized()
        u = v.cross(d)
        rows.append(
            [V(p) + r * (u * cos(j * tau / n) + v * sin(j * tau / n)) for j in range(n)]
        )
    surface(rows, m, bone)


def chain_weights(prefix, t):
    a = min(4, t * 5)
    i = min(3, int(a))
    return {prefix + str(i): 1 - a + i, prefix + str(i + 1): a - i}


def steps(n):
    return [i / n for i in range(n + 1)]


for s, side in [(1, "R"), (-1, "L")]:
    locks, tails = names(side)
    braid = lambda t: chain_weights(locks, t)
    drape = lambda t: chain_weights(tails, t)
    # Face-framing locks sweep over each shoulder.
    for i in range(2):
        rows = []
        for t in steps(19):
            x = s * (0.092 + 0.016 * i + 0.026 * sin(6 * t) + 0.019 * t)
            y = 0.037 + 0.078 * t - 0.011 * i
            z = 1.537 - t * (0.257 - 0.044 * i)
            w = 0.014 * (1 - t**3) + 0.0004
            rows.append(
                [
                    (x + w * cos(j * tau / 7), y + w * 0.61 * sin(j * tau / 7), z)
                    for j in reversed(range(7))
                ]
            )
        surface(rows, pearl, head)
    # A fan of tapering S curves, with staggered tips and a second layer of flyaways.
    for i in range(11):
        rows = []
        for t in steps(23):
            a = i * 2.4
            length = (0.556 if jade else 0.505) + 0.066 * sin(a)
            x = s * (
                (0.005 + 0.111 * i / 10) * (0.64 + 0.75 * t)
                + (0.039 if jade else 0.024) * sin(t * 11 + a * 0.24) * t
                + (0.007 if jade else 0.041) * t * t
            )
            y = -0.081 - 0.047 * sin(t * pi * 0.88) - 0.04 * t + 0.019 * sin(a + 9 * t)
            z = 1.525 - length * t
            w = (0.036 if i < 8 else 0.019) * (0.025 + (1 - t**3) ** 0.82)
            rows.append(
                [
                    (
                        x + w * cos(j * tau / 8),
                        y + 0.61 * w * sin(j * tau / 8),
                        z + 0.27 * w * cos(j * tau / 8),
                    )
                    for j in reversed(range(8))
                ]
            )
        surface(rows, ash if i % 4 == 2 else pearl, braid)
    # Separate overlapping petals share a pinned waist and open above the knees.
    for back in (False, True):
        prefix = "Skirt_" + ("B" if back else "") + side + "_"
        for layer, fabric in enumerate([blue, trim, silk, mist]):
            length = ([0.81, 0.66, 0.74, 0.49] if back else [0.69, 0.51, 0.61, 0.38])[layer]
            def panel(t):
                f = min(3, max(0, t*length/0.202 - 0.35))
                k = min(2, int(f))
                w = min(1, t*9)
                return {hips:1-w, prefix+str(k):w*(1+k-f), prefix+str(k+1):w*(f-k)}
            rows = []
            for t in steps(16):
                row = []
                for u in steps(10):
                    slit = 0.05 + 0.77 * min(1, t*length*4)**0.85
                    lo, hi = (1.54, pi+0.018) if back else (slit, 1.87)
                    a = lo + (hi-lo)*u + 0.085*sin(pi*t) + 0.035*layer*(1-2*u)
                    drop = t*length*(1-(0.13 if back else 0.24)*abs(2*u-1)**2)
                    flare = 0.12*drop**0.53 + 0.31*drop**1.65 + layer*(0.003+0.026*drop)
                    flare += (0.008+0.023*drop)*sin(12*a+2*t)*min(1,6*t)
                    row.append((s*(0.142+flare)*sin(a), 0.008+(0.105+flare)*cos(a), 0.976-drop))
                rows.append(row if s==1 else row[::-1])
            surface(rows, fabric, panel, False)
            if layer < 2:
                cable(rows[-1], 0.003, lambda _:panel(1))
                cable([row[0 if s==1 else -1] for row in rows], 0.0024, panel)
                # A gold lance inset follows the same deformation as the petal.
                for j in (-1,1):
                    cable([V(row[5+j*round(2*sin(pi*t))])+V((0.004*s,0,0))
                           for t,row in zip(steps(16),rows)],0.0017,panel)
    for i in range(2):
        rows = []
        for t in steps(20):
            x = 0.098 + 0.256*t + 0.064*sin(6*t+i)*t
            y = -0.077 - 0.426*t - 0.034*i
            rows.append([(s*(x+(u-0.5)*(0.055+0.09*sin(pi*t))), y+0.019*sin(6*u+9*t),
                          0.973-t*(0.811-0.128*i-0.084*u)) for u in steps(6)])
        surface(rows, silk if i==0 else mist, drape, False)
        cable([row[0] for row in rows],0.002,drape)
    # Swept temple leaves, a split diadem and a pendant.
    cable([(s*0.108*sin(1.6*t),0.119*cos(1.6*t),1.537+0.056*sin(pi*t)) for t in steps(24)],0.003,head)
    for i in range(4):
        rows = []
        for t in steps(9):
            x = s*(0.086+0.009*i+0.021*t)
            y = 0.078-0.022*i-0.028*t
            z = 1.55-0.011*i+t*(0.071-0.007*i)
            w = 0.0003+0.011*sin(pi*t)
            rows.append([(x+w*cos(j*tau/6),y+w*sin(j*tau/6),z) for j in range(6)])
        surface(rows, gold if i%2==0 else blue,head)
    if jade:
        for r in (0.027,0.035):
            cable([(s*(0.103+r*cos(4.8*t+0.7)),0.061,1.514+r*sin(4.8*t+0.7))
                   for t in steps(22)],0.003,head)
    for x, r, part in [
        (0.201, 0.041, "UpperArm"),
        (0.214, 0.04, "UpperArm"),
        (0.49, 0.025, "LowerArm"),
        (0.513, 0.024, "LowerArm"),
    ]:
        cable(
            [
                (
                    s * x,
                    (0.011 if x > 0.4 else -0.003) + r * cos(t * tau),
                    1.3 + r * sin(t * tau),
                )
                for t in steps(24)
            ],
            0.004,
            "J_Bip_" + side + "_" + part,
        )
    for h, r in [(0.159, 0.044), (0.184, 0.041), (0.195, 0.039)]:
        cable(
            [
                (s * 0.047 + r * 0.84 * cos(t * tau), -0.029 + r * sin(t * tau), h)
                for t in steps(22)
            ],
            0.003,
            "J_Bip_" + side + "_LowerLeg",
        )
    for a in [0, pi]:
        cable(
            [
                (
                    s * 0.047 + 0.035 * cos(a + 4 * t),
                    -0.025 + 0.049 * sin(a + 4 * t),
                    0.088 + 0.082 * t,
                )
                for t in steps(16)
            ],
            0.005,
            "J_Bip_" + side + "_Foot",
            blue,
        )
    for h in [0.734, 0.75]:
        if s == 1:
            cable(
                [
                    (
                        0.069 + 0.069 * cos(t * tau),
                        0.002 + 0.074 * sin(t * tau),
                        h + 0.009 * sin(t * tau),
                    )
                    for t in steps(32)
                ],
                0.003,
                "J_Bip_R_UpperLeg",
            )
    cable(
        [
            (
                s * 0.149 * sin(t * pi),
                0.009 + 0.098 * cos(t * pi),
                0.938 + 0.067 * sin(pi * t),
            )
            for t in steps(36)
        ],
        0.004,
        hips,
    )
    cable(
        [(s * 0.039 * t, 0.142 - 0.099 * t, 1.213 + 0.13 * t) for t in steps(14)],
        0.003,
        chest,
    )
    cable(
        [
            (
                s * (0.061 + 0.033 * sin(t * pi)),
                0.123 - 0.185 * t,
                1.249 + 0.093 * sin(t * pi),
            )
            for t in steps(20)
        ],
        0.005,
        chest,
        blue,
    )
    for z in [1.156, 1.165]:
        cable(
            [
                (
                    s * 0.115 * sin(pi * t),
                    0.04 + 0.09 * cos(pi * t),
                    z + 0.031 * (1 - sin(pi * t)),
                )
                for t in steps(30)
            ],
            0.0025,
            chest,
        )
    for h in [0.946, 0.958]:
        cable(
            [
                (
                    s * 0.146 * sin(t * pi),
                    0.007 + 0.096 * cos(t * pi),
                    h + 0.064 * sin(pi * t),
                )
                for t in steps(32)
            ],
            0.0016,
            hips,
        )
    for t0 in [0.0, 0.5]:
        cable(
            [
                (
                    s * (0.008 + 0.044 * t),
                    0.145 - 0.016 * t,
                    1.203 + 0.014 * sin(t * tau + t0 * pi) - 0.028 * t,
                )
                for t in steps(15)
            ],
            0.0026,
            chest,
        )
    cable(
        [
            (s * (0.041 + 0.03 * sin(t * tau)), 0.052 + 0.064 * t, 1.342 - 0.074 * t)
            for t in steps(22)
        ],
        0.0025,
        chest,
    )
for z,y,r,bone in [(1.535,0.12,0.011,head),(1.204,0.151,0.021,chest),(0.953,0.122,0.024,hips)]:
    for size,material,offset in [(r,gold,0),(0.72*r,blue if jade else trim,0.006)]:
        surface([[(size*cos(tau*j/6)*w,y+offset+0.38*size*sin(tau*j/6)*w,z+size*h)
                  for j in range(6)] for h,w in [(-1.55,0.01),(0,1),(1.25,0.01)]],material,bone)
mesh = bpy.data.meshes.new(hero + " Regalia")
mesh.from_pydata(verts, [], faces)
o = bpy.data.objects.new(hero + " Regalia", mesh)
scene.collection.objects.link(o)
for m in materials:
    mesh.materials.append(m)
for p, i in zip(mesh.polygons, indices):
    p.material_index = i
    p.use_smooth = True
for i, w in enumerate(weights):
    for name, value in w.items():
        if value > 0:
            (o.vertex_groups.get(name) or o.vertex_groups.new(name=name)).add(
                [i], value, "REPLACE"
            )
bind(o)
bpy.ops.object.select_all(action="DESELECT")
for obj in scene.objects:
    if obj.parent == rig and obj.type == "MESH" and obj not in (face, hair, body):
        obj.select_set(True)
bpy.context.view_layer.objects.active = o
bpy.ops.object.join()
rig.rotation_mode = "XYZ"
rig.rotation_euler.z = pi
rig.scale = (1.8 / max(v.co.z for v in hair.data.vertices),) * 3
bpy.context.view_layer.update()
out = root / f"public/models/characters/{hero}.glb"
out.parent.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_extras=True,
    export_animations=False,
    export_yup=True,
    export_morph_normal=False,
)
if "--turnaround" in sys.argv:
    exec(Path(__file__).with_name("turnaround.py").read_text())
