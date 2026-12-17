"""Run from the repo root with blender -b --factory-startup --python $PWD/tools/hub/build_kit.py."""
import bpy
from pathlib import Path
from math import pi, cos, sin

bpy.ops.wm.read_factory_settings(use_empty=True)
# Profiles are (elevation, radius). Unit height, unit footprint diameter.
profiles = {
    "Shaft": [(0,.5),(.038,.5),(.06,.418),(.1,.41),(.72,.38),(.91,.344),(.93,.426),(.947,.403),(.975,.5),(1,.5)],
    "Baluster": [(0,.46),(.1,.46),(.18,.34),(.32,.5),(.45,.44),(.67,.22),(.8,.24),(.9,.41),(1,.41)],
    "Urn": [(0,.29),(.05,.32),(.24,.21),(.42,.43),(.64,.5),(.89,.4),(.94,.49),(1,.48)],
    "Foot": [(0,.5),(.25,.5),(.32,.47),(.4,.4),(.5,.45),(.66,.45),(.73,.39),(.95,.35),(1,.35)],
    "Lantern": [(0,.1),(.08,.24),(.15,.33),(.7,.46),(.74,.5),(.83,.24),(.96,.09),(1,.05)],
}
for name, profile in profiles.items():
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    bsdf=nodes.get('Principled BSDF')
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.new(name+'_ORM',width=8,height=8)
    tex.image.colorspace_settings.name='Non-Color'
    rough, metal=(.29,.81) if name=='Lantern' else (.82,0)
    tex.image.pixels=[1.,rough,metal,1.]*64
    tex.image.pack()
    rgb=nodes.new('ShaderNodeSeparateColor')
    links.new(tex.outputs[0],rgb.inputs[0])
    links.new(rgb.outputs[1],bsdf.inputs['Roughness'])
    links.new(rgb.outputs[2],bsdf.inputs['Metallic'])
    for level in (0,1):
        verts,faces=[],[]
        label=name+'_LOD'+str(level)
        n=(48 if name=='Shaft' else 12) if not level else (12 if name=='Shaft' else 6)
        contour=profile if not level else profile[::2]+([profile[-1]] if len(profile)%2==0 else [])
        for i,(h,r) in enumerate(contour):
            for j in range(n):
                t=j*2*pi/n
                size=r*(.916 if name=='Shaft' and n==48 and .06<=h<=.91 and j%3==1 else 1)
                verts.append((cos(t)*size,sin(t)*size,h))
                if i:
                    k,l=i*n+j,i*n+(j+1)%n
                    faces.append((k-n,l-n,l,k))
        faces.extend((tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))))
        mesh=bpy.data.meshes.new(label)
        mesh.from_pydata(verts,[],faces)
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(label,mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        mesh.uv_layers.new(name='UVMap')
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(island_margin=.013)
        bpy.ops.object.mode_set(mode='OBJECT')
        mesh.uv_layers.new(name='Lightmap',do_init=True)
        mesh.uv_layers.active_index=0
        obj.select_set(False)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[2]/'src/hub/kit/coastal.glb'),export_format='GLB',export_yup=True,export_texcoords=True,export_tangents=False)
