"""Build Roxie (5* Sapphire Celestial Goddess) GLB from CC0 Orla base + Astrolabe accessories."""
import bpy
import bmesh
from math import pi, tau, sin, cos
from mathutils import Vector, Matrix
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEX_DIR = ROOT / '.cache/orla_tex'
OUT_GLB = ROOT / 'src/hub/kit/Roxie.glb'
OUT_IMG = ROOT / '.cache/roxie-turnaround.png'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / '.cache/orla_tmp.glb'))

if 'Icosphere' in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects['Icosphere'], do_unlink=True)

arm = bpy.data.objects['Armature']
body_obj = bpy.data.objects['Body']
face_obj = bpy.data.objects['Face']
hair_obj = bpy.data.objects['Hair001']

# Clean old uniform/boot geometry from Body while preserving all skin geometry & weights
bpy.context.view_layer.objects.active = body_obj
bm = bmesh.new()
bm.from_mesh(body_obj.data)
remove_slots = {
    i for i, m in enumerate(body_obj.data.materials)
    if m and ('Tops_01' in m.name or 'Shoes_01' in m.name or 'HairBack' in m.name)
}
del_faces = [f for f in bm.faces if f.material_index in remove_slots]
if del_faces:
    bmesh.ops.delete(bm, geom=del_faces, context='FACES')
bm.to_mesh(body_obj.data)
bm.free()
for i in sorted(remove_slots, reverse=True):
    bpy.context.view_layer.objects.active = body_obj
    body_obj.active_material_index = i
    bpy.ops.object.material_slot_remove()

# Trim Orla's short bob side-puffs & back bulb from Hair001, keeping bangs + top crown + cheek locks
bpy.context.view_layer.objects.active = hair_obj
hbm = bmesh.new()
hbm.from_mesh(hair_obj.data)
del_h = []
for f in hbm.faces:
    cx = sum(v.co.x for v in f.verts) / len(f.verts)
    cy = sum(v.co.y for v in f.verts) / len(f.verts)
    cz = sum(v.co.z for v in f.verts) / len(f.verts)
    if cz < 1.255 and cy < 0.03:
        del_h.append(f)
    elif cz < 1.325 and abs(cx) > 0.086 and cy < 0.045:
        del_h.append(f)
if del_h:
    bmesh.ops.delete(hbm, geom=del_h, context='FACES')
hbm.to_mesh(hair_obj.data)
hbm.free()

# Fix face shape key names BEFORE scaling
shape_rename = {
    'target_0': 'A',
    'target_1': 'Blink',
    'target_2': 'Angry',
    'target_3': 'Fun',
    'target_4': 'Joy',
}
if face_obj.data.shape_keys:
    for kb in face_obj.data.shape_keys.key_blocks:
        if kb.name in shape_rename:
            kb.name = shape_rename[kb.name]

# Cleanly unparent children before applying identical scale to Armature & meshes
SCALE_XY = 1.175 * 0.96
SCALE_Z = 1.175
children = [o for o in (body_obj, face_obj, hair_obj)]
for o in children:
    o.parent = None
    o.matrix_parent_inverse.identity()

bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
arm.scale = (SCALE_XY, SCALE_XY, SCALE_Z)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

for obj in (body_obj, hair_obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    obj.scale = (SCALE_XY, SCALE_XY, SCALE_Z)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.parent = arm

# Scale Face mesh vertices + all shape keys directly so shape keys preserve 100% cleanly
face_obj.scale = (1.0, 1.0, 1.0)
if face_obj.data.shape_keys:
    for kb in face_obj.data.shape_keys.key_blocks:
        for d in kb.data:
            d.co.x *= SCALE_XY
            d.co.y *= SCALE_XY
            d.co.z *= SCALE_Z
for v in face_obj.data.vertices:
    v.co.x *= SCALE_XY
    v.co.y *= SCALE_XY
    v.co.z *= SCALE_Z
face_obj.data.update()
face_obj.parent = arm
# Keep valid empty parent hierarchies normalized
for emp in bpy.data.objects:
    if emp.type == 'EMPTY' and emp.parent == arm:
        emp.scale = (1.0, 1.0, 1.0)

# Swap repainted textures & rebuild clean Principled BSDF for Hair & Iris so colors match design bible
def set_clean_texture_mat(m, img_path, kind, rough=0.4, tint=(1, 1, 1, 1)):
    img = bpy.data.images.load(str(img_path), check_existing=True)
    img.pack()
    m['sanctuarySurface'] = kind
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = rough
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    if tint != (1, 1, 1, 1):
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs[7].default_value = tint
        nt.links.new(tex.outputs['Color'], mix.inputs[6])
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    else:
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    m.surface_render_method = 'DITHERED'

for m in face_obj.data.materials:
    if not m:
        continue
    if 'EyeIris' in m.name:
        set_clean_texture_mat(m, TEX_DIR / 'roxie_iris.png', 'eye', 0.22, (1.15, 0.98, 0.72, 1.0))
    elif 'SKIN' in m.name:
        m['sanctuarySurface'] = 'skin'
    elif 'EYE' in m.name:
        m['sanctuarySurface'] = 'eye'

for m in body_obj.data.materials:
    if not m:
        continue
    if 'Body_00' in m.name:
        set_clean_texture_mat(m, TEX_DIR / 'roxie_body.png', 'skin', 0.52)

for m in hair_obj.data.materials:
    if not m:
        continue
    tex_name = 'roxie_hair_02.png' if '02' in m.name else ('roxie_hair_03.png' if '03' in m.name else 'roxie_hair_01.png')
    set_clean_texture_mat(m, TEX_DIR / tex_name, 'hair', 0.26, (1.0, 0.98, 0.94, 1.0))

# Query helpers on clean scaled Body mesh
bpy.context.view_layer.update()
skin_verts = [v.co.copy() for v in body_obj.data.vertices]
def body_radius_at(z_val, theta, center_x=0.0, center_y=0.008, z_tol=0.030, max_x=0.165):
    dir_x, dir_y = sin(theta), cos(theta)
    best = 0.052
    found = False
    for v in skin_verts:
        if abs(v.z - z_val) > z_tol or abs(v.x) > max_x:
            continue
        dx, dy = v.x - center_x, v.y - center_y
        proj = dx * dir_x + dy * dir_y
        perp = abs(dx * dir_y - dy * dir_x)
        if proj > 0 and perp < max(0.032, proj * 0.42):
            if not found or proj > best:
                best = proj
                found = True
    return best

def limb_verts_near(bone_head, bone_tail, max_perp=0.068):
    d = bone_tail - bone_head
    L = d.length
    u = d / max(1e-6, L)
    res = []
    for v in skin_verts:
        rel = v - bone_head
        t = rel.dot(u)
        if -0.015 <= t <= L + 0.015:
            p = rel - u * t
            if p.length < max_perp:
                res.append((t, p))
    return res

def limb_radius(samples, t_target, angle_vec, fallback=0.038):
    best = fallback
    found = False
    for t, p in samples:
        if abs(t - t_target) > 0.022:
            continue
        proj = p.dot(angle_vec)
        perp = (p - angle_vec * proj).length
        if proj > 0 and perp < max(0.016, proj * 0.55):
            if not found or proj > best:
                best = proj
                found = True
    return best

def make_mat(name, kind, col, rough, metal=0.0, alpha=1.0, emit=None, vcol=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m['sanctuarySurface'] = kind
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Alpha'].default_value = alpha
    if vcol:
        attr = nt.nodes.new('ShaderNodeAttribute')
        attr.attribute_name = 'Col'
        nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*col, 1.0)
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 1.5
    if alpha < 1.0:
        m.surface_render_method = 'BLENDED'
        m.use_backface_culling = False
    return m

mat_navy = make_mat('Roxie_MidnightSapphire_satin', 'satin', (0.042, 0.092, 0.275), 0.34, 0.05)
mat_ivory = make_mat('Roxie_IvorySilk_satin', 'satin', (0.95, 0.92, 0.87), 0.35)
mat_gold = make_mat('Roxie_ChampagneGold_brass', 'brass', (0.92, 0.72, 0.32), 0.24, 0.92)
mat_gem = make_mat('Roxie_PolarisGem_emitter', 'emitter', (0.08, 0.45, 0.95), 0.08, 0.0, 1.0, (0.10, 0.50, 0.98))
mat_skirt = make_mat('Roxie_StarlightSkirt_cloth', 'cloth', (0.7, 0.8, 0.95), 0.30, 0.0, 0.94, None, vcol=True)
mat_strap = make_mat('Roxie_Sandals_leather', 'leather', (0.06, 0.13, 0.34), 0.44)
mat_hair_ext = make_mat('Roxie_SilverHair_hair', 'hair', (0.96, 0.94, 0.90), 0.25, 0.0, 1.0, None, vcol=True)

# Add back-hair spring chains to Armature
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
head_eb = eb['J_Bip_C_Head']
r_hand_eb = eb['J_Bip_R_Hand']

hair_chains = {}
for label, x0, y0, flare_x in [
    ('HairBackL', -0.072, -0.078, -0.048),
    ('HairBackC',  0.000, -0.095,  0.000),
    ('HairBackR',  0.072, -0.078,  0.048),
    ('HairSideL', -0.085,  0.025, -0.025),
    ('HairSideR',  0.085,  0.025,  0.025),
]:
    prev = head_eb
    chain = []
    span = 0.46 if 'Side' in label else 0.64
    pts = [
        Vector((x0, y0, head_eb.head.z + 0.10)),
        Vector((x0 + flare_x * 0.4, y0 - (0.01 if 'Side' in label else 0.04), head_eb.head.z + 0.02 - span * 0.22)),
        Vector((x0 + flare_x * 0.9, y0 - (0.015 if 'Side' in label else 0.06), head_eb.head.z + 0.02 - span * 0.50)),
        Vector((x0 + flare_x * 1.2, y0 - (0.01 if 'Side' in label else 0.065), head_eb.head.z + 0.02 - span * 0.76)),
        Vector((x0 + flare_x * 1.4, y0 - (0.005 if 'Side' in label else 0.055), head_eb.head.z + 0.02 - span)),
    ]
    for idx in range(4):
        b = eb.new(f'{label}_{idx}')
        b.head = pts[idx]
        b.tail = pts[idx + 1]
        b.parent = prev
        prev = b
        chain.append((b.name, b.head.copy(), b.tail.copy()))
    hair_chains[label] = chain

head_z_val = head_eb.head.z
r_hand_pos = r_hand_eb.head.copy()
bone_pts = {b.name: (b.head.copy(), b.tail.copy()) for b in eb}
bpy.ops.object.mode_set(mode='OBJECT')

outfit_bm = bmesh.new()
vcol_layer = outfit_bm.loops.layers.color.new('Col')
WEIGHTS = {}
vert_cols = {}
def reg_vert(co, col=(1, 1, 1, 1), weights=()):
    v = outfit_bm.verts.new(co)
    WEIGHTS[v] = list(weights)
    vert_cols[v] = col
    return v

def add_quad(v0, v1, v2, v3, mat_idx):
    try:
        f = outfit_bm.faces.new((v0, v1, v2, v3))
        f.material_index = mat_idx
        f.smooth = True
        for loop in f.loops:
            loop[vcol_layer] = vert_cols.get(loop.vert, (1, 1, 1, 1))
        return f
    except ValueError:
        return None

def hip_weight(z_val, theta):
    hips_z = bone_pts['J_Bip_C_Hips'][0].z
    spine_z = bone_pts['J_Bip_C_Spine'][0].z
    chest_z = bone_pts['J_Bip_C_Chest'][0].z
    upper_z = bone_pts['J_Bip_C_UpperChest'][0].z
    if z_val >= upper_z:
        return [('J_Bip_C_UpperChest', 1.0)]
    if z_val >= chest_z:
        t = (z_val - chest_z) / max(1e-4, upper_z - chest_z)
        return [('J_Bip_C_Chest', 1.0 - t), ('J_Bip_C_UpperChest', t)]
    if z_val >= spine_z:
        t = (z_val - spine_z) / max(1e-4, chest_z - spine_z)
        return [('J_Bip_C_Spine', 1.0 - t), ('J_Bip_C_Chest', t)]
    if z_val >= hips_z - 0.03:
        t = max(0.0, min(1.0, (z_val - (hips_z - 0.03)) / max(1e-4, spine_z - hips_z + 0.03)))
        return [('J_Bip_C_Hips', 1.0 - t * 0.6), ('J_Bip_C_Spine', t * 0.6)]
    leg = 'J_Bip_L_UpperLeg' if sin(theta) < -0.02 else ('J_Bip_R_UpperLeg' if sin(theta) > 0.02 else 'J_Bip_C_Hips')
    blend = max(0.0, min(1.0, (hips_z - z_val) / 0.13))
    if leg == 'J_Bip_C_Hips':
        return [('J_Bip_C_Hips', 1.0)]
    return [('J_Bip_C_Hips', 1.0 - blend), (leg, blend)]

# A. Midnight-Sapphire High-Waisted Shorts + Gold V-Trim
hips_z = bone_pts['J_Bip_C_Hips'][0].z
shorts_top = hips_z + 0.042
shorts_bot = hips_z - 0.11
S_RINGS, S_SEGS = 7, 28
s_grid = []
for ri in range(S_RINGS):
    u = ri / (S_RINGS - 1)
    ring = []
    for si in range(S_SEGS):
        th = tau * si / S_SEGS
        v_dip = 0.024 * max(0.0, cos(th))
        z = shorts_bot + (shorts_top - v_dip * (1 if u > 0.65 else 0) - shorts_bot) * u
        cleft = abs(sin(th))
        cx = 0.0 if (u > 0.55 or cleft < 0.15) else (-0.015 if sin(th) < 0 else 0.015) * (1 - u)
        rad = body_radius_at(z, th, center_x=cx, z_tol=0.026, max_x=0.22) + 0.0045
        if cleft < 0.12 and u < 0.35:
            z += 0.022 * (1 - u / 0.35)
        ring.append(reg_vert((cx + rad * sin(th), 0.008 + rad * cos(th), z), weights=hip_weight(z, th)))
    s_grid.append(ring)
for ri in range(S_RINGS - 1):
    mat = 2 if ri == S_RINGS - 2 else 0
    for si in range(S_SEGS):
        sn = (si + 1) % S_SEGS
        add_quad(s_grid[ri][si], s_grid[ri][sn], s_grid[ri + 1][sn], s_grid[ri + 1][si], mat)

# B. Contoured Ivory & Midnight-Sapphire Halter Bodice (torso ONLY, never grabbing T-pose arms!)
chest_z = bone_pts['J_Bip_C_Chest'][0].z
upper_z = bone_pts['J_Bip_C_UpperChest'][0].z
neck_z = bone_pts['J_Bip_C_Neck'][0].z
B_RINGS, B_SEGS = 7, 28
b_grid = []
bodice_low = chest_z + 0.032
bodice_high = upper_z + 0.062
for ri in range(B_RINGS):
    u = ri / (B_RINGS - 1)
    ring = []
    for si in range(B_SEGS):
        th = tau * si / B_SEGS
        z = bodice_low + (bodice_high - bodice_low) * u
        front = cos(th)
        if u > 0.65 and front < -0.15:
            z -= 0.035 * (-front)
        rad = min(0.15, body_radius_at(z, th, z_tol=0.022, max_x=0.145)) + 0.0055
        if front > 0.18 and 0.15 < u < 0.85:
            rad += 0.007 * sin(u * pi) * front
        ring.append(reg_vert((rad * sin(th), 0.008 + rad * cos(th), z), weights=hip_weight(z, th)))
    b_grid.append(ring)
for ri in range(B_RINGS - 1):
    for si in range(B_SEGS):
        sn = (si + 1) % B_SEGS
        th = tau * (si + 0.5) / B_SEGS
        if ri in (0, B_RINGS - 2):
            mat = 2
        elif cos(th) > 0.35 and abs(sin(th)) > 0.16 and ri >= 1:
            mat = 1
        else:
            mat = 0
        add_quad(b_grid[ri][si], b_grid[ri][sn], b_grid[ri + 1][sn], b_grid[ri + 1][si], mat)

# Two slender gold+ivory halter straps up to neck choker
for side_x in (-0.052, 0.052):
    r_ch = body_radius_at(bodice_high, 0.25 if side_x > 0 else -0.25, max_x=0.14) + 0.007
    p_bot = Vector((side_x, 0.008 + r_ch, bodice_high))
    p_top = Vector((side_x * 0.65, 0.048, neck_z + 0.005))
    perp = Vector((0.011, 0, 0))
    v0 = reg_vert(p_bot - perp, weights=[('J_Bip_C_UpperChest', 1.0)])
    v1 = reg_vert(p_bot + perp, weights=[('J_Bip_C_UpperChest', 1.0)])
    v2 = reg_vert(p_top + perp, weights=[('J_Bip_C_Neck', 1.0)])
    v3 = reg_vert(p_top - perp, weights=[('J_Bip_C_Neck', 1.0)])
    add_quad(v0, v1, v2, v3, 2)

# Sapphire Sternum Brooch + Gold Choker
brooch_z = (bodice_low + bodice_high) * 0.52
brooch_y = 0.008 + body_radius_at(brooch_z, 0.0, max_x=0.14) + 0.013
def add_gem_disc(cx, cy, cz, r, depth, mat_idx, w_list):
    c = reg_vert((cx, cy + depth, cz), weights=w_list)
    ring = [reg_vert((cx + r * cos(tau * k / 8), cy, cz + r * sin(tau * k / 8)), weights=w_list) for k in range(8)]
    for k in range(8):
        kn = (k + 1) % 8
        try:
            f = outfit_bm.faces.new((ring[k], ring[kn], c))
            f.material_index = mat_idx
        except ValueError:
            pass
add_gem_disc(0.0, brooch_y, brooch_z, 0.022, 0.007, 2, [('J_Bip_C_UpperChest', 1.0)])
add_gem_disc(0.0, brooch_y + 0.002, brooch_z, 0.015, 0.008, 3, [('J_Bip_C_UpperChest', 1.0)])

neck_r = body_radius_at(neck_z + 0.012, pi * 0.5, z_tol=0.02, max_x=0.08) + 0.006
for si in range(18):
    a0, a1 = tau * si / 18, tau * (si + 1) / 18
    v0 = reg_vert((neck_r * sin(a0), 0.008 + neck_r * cos(a0), neck_z), weights=[('J_Bip_C_Neck', 1.0)])
    v1 = reg_vert((neck_r * sin(a1), 0.008 + neck_r * cos(a1), neck_z), weights=[('J_Bip_C_Neck', 1.0)])
    v2 = reg_vert((neck_r * sin(a1), 0.008 + neck_r * cos(a1), neck_z + 0.022), weights=[('J_Bip_C_Neck', 1.0)])
    v3 = reg_vert((neck_r * sin(a0), 0.008 + neck_r * cos(a0), neck_z + 0.022), weights=[('J_Bip_C_Neck', 1.0)])
    add_quad(v0, v1, v2, v3, 2)

# C. Tapered Open-Front Flaring Starlight Coat-Tail Skirt (weighted to SkirtSide + SkirtBack)
skirt_top = shorts_top - 0.008
skirt_len = 0.61
SK_ROWS, SK_COLS = 9, 22
skirt_cols_verts = []
for ci in range(SK_COLS):
    u = ci / (SK_COLS - 1)
    th = 0.52 + (tau - 1.04) * u
    col_verts = []
    for ri in range(SK_ROWS):
        t = ri / (SK_ROWS - 1)
        r_base = body_radius_at(skirt_top, th, z_tol=0.028, max_x=0.22) + 0.007
        flare = r_base + t * (0.115 + 0.055 * abs(sin(th)))
        # Open front curves smoothly back toward side hips at top (no square box corners!)
        front_cut = max(0.0, cos(th)) * 0.14 * (1 - t)
        z = skirt_top - skirt_len * (t ** 0.94) + front_cut * 0.5
        z -= 0.06 * t * max(0.0, -cos(th * 2.0))
        if t < 0.35:
            k = t / 0.35
            col = (0.95 - k * 0.45, 0.93 - k * 0.23, 0.89 + k * 0.07, 1.0)
        else:
            k = (t - 0.35) / 0.65
            col = (0.50 - k * 0.44, 0.70 - k * 0.52, 0.96 - k * 0.46, 1.0)
        if ci in (0, SK_COLS - 1) or ri == SK_ROWS - 1:
            col = (0.94, 0.78, 0.38, 1.0)
        side = 'L' if sin(th) < 0 else 'R'
        is_back = cos(th) < -0.35
        b_prefix = f'J_Sec_{side}_Skirt' + ('Back' if is_back else 'Side')
        if t < 0.18:
            w = [('J_Bip_C_Hips', 0.70), (f'{b_prefix}0', 0.30)]
        elif t < 0.48:
            k = (t - 0.18) / 0.30
            w = [(f'{b_prefix}0', 1.0 - k), (f'{b_prefix}1', k)]
        elif t < 0.78:
            k = (t - 0.48) / 0.30
            w = [(f'{b_prefix}1', 1.0 - k), (f'{b_prefix}2', k)]
        else:
            k = (t - 0.78) / 0.22
            w = [(f'{b_prefix}2', 1.0 - k * 0.6), (f'{b_prefix}2_end', k * 0.6)]
        col_verts.append(reg_vert((flare * sin(th), 0.008 + flare * cos(th), z), col=col, weights=w))
    skirt_cols_verts.append(col_verts)

for ci in range(SK_COLS - 1):
    for ri in range(SK_ROWS - 1):
        mat = 2 if (ci in (0, SK_COLS - 2) or ri == SK_ROWS - 2) else 4
        add_quad(
            skirt_cols_verts[ci][ri], skirt_cols_verts[ci + 1][ri],
            skirt_cols_verts[ci + 1][ri + 1], skirt_cols_verts[ci][ri + 1], mat,
        )

# D. Long Flowing Silver-Platinum Back & Shoulder Locks (rigged to HairBack & HairSide chains)
for label, x0, y0, spread, width, span in [
    ('HairBackL', -0.072, -0.088, -0.052, 0.082, 0.64),
    ('HairBackC',  0.000, -0.105,  0.000, 0.102, 0.68),
    ('HairBackR',  0.072, -0.088,  0.052, 0.082, 0.64),
    ('HairSideL', -0.082,  0.022, -0.024, 0.042, 0.46),
    ('HairSideR',  0.082,  0.022,  0.024, 0.042, 0.46),
]:
    chain = hair_chains[label]
    rows = []
    H_STEPS, H_COLS = 9, 5
    for si in range(H_STEPS):
        t = si / (H_STEPS - 1)
        z = head_z_val + 0.14 - t * span
        y_wave = y0 - (0.01 if 'Side' in label else 0.055) * sin(t * pi * 0.9) - 0.012 * sin(t * pi * 3.0)
        x_center = x0 + spread * (t ** 1.1)
        w_lock = width * (0.75 + 0.35 * sin(min(1.0, t * 1.1) * pi)) * (1.0 - 0.72 * (t ** 2.0))
        col_h = (0.98, 0.96 - t * 0.04, 0.94 - t * 0.14, 1.0)
        bi = min(3, int(t * 3.99))
        bname = chain[bi][0]
        next_b = chain[min(3, bi + 1)][0]
        frac = (t * 3.99) - bi
        w_h = [('J_Bip_C_Head', 1.0 - min(1.0, t * 2.2)), (bname, (1 - frac) * min(1.0, t * 2.2)), (next_b, frac * min(1.0, t * 2.2))] if t < 0.4 else [(bname, 1 - frac), (next_b, frac)]
        row = []
        for ci in range(H_COLS):
            u = ci / (H_COLS - 1) - 0.5
            dx = u * w_lock
            dy = -0.014 * (1.0 - 4.0 * u * u)
            row.append(reg_vert((x_center + dx, y_wave + dy, z), col=col_h, weights=w_h))
        rows.append(row)
    for si in range(H_STEPS - 1):
        for ci in range(H_COLS - 1):
            add_quad(rows[si][ci], rows[si][ci + 1], rows[si + 1][ci + 1], rows[si + 1][ci], 6)

# E. Tightly fitted Armlets, Wrist Bangles, Thigh Circlet & Winged Sandal Straps
def add_limb_band(bone_name, t_frac, band_h, pad, mat_idx, max_perp=0.055, segs=16):
    bh, bt = bone_pts[bone_name]
    axis = (bt - bh).normalized()
    L = (bt - bh).length
    is_horizontal = abs(axis.x) > abs(axis.z)
    if is_horizontal:
        # Sample exact arm cross-section center from skin mesh at X = target_x so cuffs never float
        up_perp = Vector((0, 0, 1))
        side_perp = Vector((0, 1, 0))
        axis_x = Vector((1, 0, 0)) if axis.x > 0 else Vector((-1, 0, 0))
        rings = []
        for dt in (-band_h * 0.5, band_h * 0.5):
            tx = bh.x + axis.x * (L * t_frac) + axis_x.x * dt
            pts = [v for v in skin_verts if abs(v.x - tx) < 0.024 and abs(v.z - bh.z) < 0.22 and abs(v.y - bh.y) < 0.14]
            cy = sum(v.y for v in pts) / len(pts) if pts else bh.y
            cz = sum(v.z for v in pts) / len(pts) if pts else bh.z
            center = Vector((tx, cy, cz))
            ring = []
            for k in range(segs):
                a = tau * k / segs
                dvec = (up_perp * cos(a) + side_perp * sin(a)).normalized()
                best = 0.032
                for v in pts:
                    rel = Vector((0, v.y - cy, v.z - cz))
                    proj = rel.dot(dvec)
                    if proj > 0 and (rel - dvec * proj).length < 0.018:
                        best = max(best, proj)
                ring.append(reg_vert(center + dvec * (best + pad), weights=[(bone_name, 1.0)]))
            rings.append(ring)
        for k in range(segs):
            kn = (k + 1) % segs
            add_quad(rings[0][k], rings[0][kn], rings[1][kn], rings[1][k], mat_idx)
        return
    samples = limb_verts_near(bh, bt, max_perp=max_perp)
    up_perp = axis.orthogonal().normalized()
    side_perp = axis.cross(up_perp).normalized()
    rings = []
    for dt in (-band_h * 0.5, band_h * 0.5):
        center = bh + axis * (L * t_frac + dt)
        ring = []
        for k in range(segs):
            a = tau * k / segs
            dvec = (up_perp * cos(a) + side_perp * sin(a)).normalized()
            r = limb_radius(samples, L * t_frac + dt, dvec, 0.033) + pad
            ring.append(reg_vert(center + dvec * r, weights=[(bone_name, 1.0)]))
        rings.append(ring)
    for k in range(segs):
        kn = (k + 1) % segs
        add_quad(rings[0][k], rings[0][kn], rings[1][kn], rings[1][k], mat_idx)

add_limb_band('J_Bip_L_UpperLeg', 0.36, 0.020, 0.005, 2, max_perp=0.068)
for side in ('L', 'R'):
    add_limb_band(f'J_Bip_{side}_LowerLeg', 0.90, 0.022, 0.0035, 5, max_perp=0.045)
    add_limb_band(f'J_Bip_{side}_LowerLeg', 0.96, 0.016, 0.0035, 2, max_perp=0.045)
    add_limb_band(f'J_Bip_{side}_Foot', 0.42, 0.022, 0.004, 5, max_perp=0.048)

outfit_bm.verts.ensure_lookup_table()
outfit_bm.verts.index_update()
idx_weights = [(v.index, wlist) for v, wlist in WEIGHTS.items()]
outfit_mesh = bpy.data.meshes.new('RoxieOutfitMesh')
outfit_bm.to_mesh(outfit_mesh)
outfit_bm.free()
for m in (mat_navy, mat_ivory, mat_gold, mat_gem, mat_skirt, mat_strap, mat_hair_ext):
    outfit_mesh.materials.append(m)

outfit_obj = bpy.data.objects.new('RoxieOutfit', outfit_mesh)
bpy.context.scene.collection.objects.link(outfit_obj)
outfit_obj.parent = arm
mod = outfit_obj.modifiers.new('Armature', 'ARMATURE')
mod.object = arm
vg_cache = {}
for vi, wlist in idx_weights:
    for bname, w in wlist:
        if w <= 1e-4:
            continue
        vg = vg_cache.get(bname)
        if vg is None:
            vg = outfit_obj.vertex_groups.new(name=bname)
            vg_cache[bname] = vg
        vg.add([vi], w, 'REPLACE')

# 7. Mount Astrolabe accessories cleanly onto Head, Ankles, and Hips
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'src/hub/kit/Astrolabe.glb'))
if 'Astrolabe' in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects['Astrolabe'], do_unlink=True)

head_h = bone_pts['J_Bip_C_Head'][0]
ank_l = bone_pts['J_Bip_L_Foot'][0]
ank_r = bone_pts['J_Bip_R_Foot'][0]

for m in bpy.data.materials:
    if 'chiffon' in m.name.lower():
        m['sanctuarySurface'] = 'cloth'
    elif 'gold' in m.name.lower() or 'moonstone' in m.name.lower():
        m['sanctuarySurface'] = 'brass'
    elif 'polaris' in m.name.lower():
        m['sanctuarySurface'] = 'emitter'

def mount_accessory(name, parent_bone, world_pos, scale_xyz=(1, 1, 1), rot_euler=(0, 0, 0)):
    ob = bpy.data.objects.get(name)
    if not ob:
        return
    ob.parent = arm
    ob.parent_type = 'BONE'
    ob.parent_bone = parent_bone
    bpy.context.view_layer.update()
    ob.matrix_world = (
        Matrix.Translation(world_pos)
        @ Matrix.Rotation(rot_euler[2], 4, 'Z')
        @ Matrix.Rotation(rot_euler[1], 4, 'Y')
        @ Matrix.Rotation(rot_euler[0], 4, 'X')
        @ Matrix.Diagonal((*scale_xyz, 1.0))
    )

mount_accessory('Lunette', 'J_Bip_C_Head', (0.0, 0.015, head_h.z + 0.145), (0.86, 0.86, 0.86), (-0.14, 0, pi))
mount_accessory('Evenstar', 'J_Bip_C_Head', (-0.088, 0.018, head_h.z + 0.025), (0.95, 0.95, 0.95), (0, 0, pi))
mount_accessory('Talon_L', 'J_Bip_L_Foot', (ank_l.x - 0.036, ank_l.y - 0.012, ank_l.z + 0.022), (0.80, 0.80, 0.80), (0, 0, pi + 0.18))
mount_accessory('Talon_R', 'J_Bip_R_Foot', (ank_r.x + 0.036, ank_r.y - 0.012, ank_r.z + 0.022), (0.80, 0.80, 0.80), (0, 0, pi - 0.18))
mount_accessory('Chiffon_L', 'J_Sec_L_SkirtSide1', (-0.035, -0.025, hips_z + 0.005), (0.82, 0.82, 0.82), (0, 0, pi + 0.14))
mount_accessory('Chiffon_R', 'J_Sec_R_SkirtSide1', (0.035, -0.025, hips_z + 0.005), (0.82, 0.82, 0.82), (0, 0, pi - 0.14))

grip = bpy.data.objects.new('WeaponGrip', None)
bpy.context.scene.collection.objects.link(grip)
grip.parent = arm
grip.parent_type = 'BONE'
grip.parent_bone = 'J_Bip_R_Hand'
grip['sanctuarySocket'] = 'grip'
bpy.context.view_layer.update()
grip.matrix_world = Matrix.Translation((r_hand_pos.x + 0.04, r_hand_pos.y + 0.02, r_hand_pos.z))

bpy.ops.file.pack_all()
scene = bpy.context.scene
def add_lamp(name, loc, energy, col):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.color = col; ld.size = 1.6
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0.92)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

add_lamp('Key', (-1.5, 2.5, 2.2), 260, (1.0, 0.95, 0.88))
add_lamp('Rim', (1.4, -2.0, 2.0), 300, (0.55, 0.82, 1.0))
add_lamp('Fill', (1.2, 2.2, 1.0), 120, (0.8, 0.88, 1.0))
cam_d = bpy.data.cameras.new('Cam')
cam_d.lens = 50
cam = bpy.data.objects.new('Cam', cam_d)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0.0, 2.85, 0.92)
cam.rotation_euler = (Vector((0, 0, 0.84)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
if scene.world is None:
    scene.world = bpy.data.worlds.new('World')
scene.world.use_nodes = True
next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (0.04, 0.06, 0.11, 1)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.resolution_x = 768
scene.render.resolution_y = 1024
scene.render.filepath = str(OUT_IMG)
bpy.ops.render.render(write_still=True)

arm.rotation_euler.z = pi
bpy.context.view_layer.update()

bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o.type in ('MESH', 'ARMATURE', 'EMPTY'):
        o.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.export_scene.gltf(
    filepath=str(OUT_GLB),
    use_selection=True,
    export_format='GLB',
    export_yup=True,
    export_extras=True,
    export_skins=True,
    export_morph=True,
    export_animations=False,
)
print('Exported:', OUT_GLB, 'size:', OUT_GLB.stat().st_size, 'bytes')
