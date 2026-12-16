"""Build local game-only resources, an ARM64 gameplay index, and an offline data kit."""
from catalog import *
import re, subprocess, io
from elftools.elf.elffile import ELFFile
import capstone

private = Path('private')
kit = private / 'kit'
target = private / 'recovered'
lib = 'lib/arm64-v8a/libMyGame.so'
classes = re.compile(r'^(BL(?:Role|Mission|Attack|Hit|Monster|GameScene|RemoteAttack|Map|Buff|WorldBoss|Hero|Battle|Combat)[a-zA-Z0-9_]*|RoleData|FightControlLayer|WorldBossData)::')
def code(z):
    b = z.read(lib)
    elf = ELFFile(io.BytesIO(b))
    syms = [s for s in elf.get_section_by_name('.dynsym').iter_symbols()
            if s['st_info'].type=='STT_FUNC' and s['st_size'] and s.name.startswith('_Z')]
    names = subprocess.run(['c++filt'], input=''.join(s.name+'\n' for s in syms), text=True,
                           capture_output=True,check=True).stdout.splitlines()
    entries={s['st_value']:(s['st_size'],name) for s,name in zip(syms,names,strict=True) if classes.match(name)}
    md=capstone.Cs(capstone.CS_ARCH_ARM64,capstone.CS_MODE_LITTLE_ENDIAN)
    md.skipdata=True
    root=target/'arm64'
    root.mkdir(parents=True,exist_ok=True)
    index=[]
    for addr,(size,name) in sorted(entries.items()):
        offset=next(elf.address_offsets(addr,size))
        listing=[]
        calls=set()
        for ins in md.disasm(b[offset:offset+size],addr):
            if ins.mnemonic=='bl' and ins.op_str.startswith('#0x'):
                callee=int(ins.op_str[1:],16)
                if callee in entries: calls.add(hex(callee))
            listing.append(f'{ins.address:x}  {ins.mnemonic} {ins.op_str}')
        if not listing: continue
        key=f'{name.split("::")[0]}-{addr:x}.asm'
        (root/key).write_text('; '+name+'\n'+'\n'.join(listing)+'\n')
        index.append(dict(function=name,virtualAddress=hex(addr),bytes=size,listing=key,directGameplayCalls=sorted(calls)))
    write(kit/'gameplay-symbols.json',{'library':lib,'sha256':hashlib.sha256(b).hexdigest(),'functions':index})
    print(len(index),'ARM64 gameplay functions')

def assets(z):
    # Strict allowlist. Leave identity databases, network config, SDKs and executables out.
    extracted=[]
    for f in z.infolist():
        path=Path(f.filename)
        if len(path.parts)<3 or path.parts[0]!='assets' or '..' in path.parts: continue
        if path.parts[1] not in ('scene','roleanimate','data','shaders','sound','ui','new_ui','testRes','items','loading'): continue
        if path.suffix.lower() not in ('.png','.jpg','.fsh','.plist','.csb','.mp3','.ogg','.wav','.vsh','.ttf','.fnt','.pvr','.ccz'): continue
        data=z.read(f)
        dest=target/path
        dest.parent.mkdir(exist_ok=True,parents=True)
        dest.write_bytes(data)
        extracted.append({'path':str(path),'sha256':hashlib.sha256(data).hexdigest(),'size':len(data)})
    print(len(extracted),'local asset files')
    write(target/'local-assets.json',extracted)

def facts(z):
    c=database(z)
    fields={'roleinfo':'id star','attack':'roleid attack_name baseATK growth object_type MinDistance distance cd effect unlock baseattr',
       'mission':'id type map x1 trigger1 x2 trigger2 x3 trigger3 x4 trigger4 attrlv maxhero recommendLevel',
       'monster_group':'id type posx monster num overmonster','map':'id name res',
       'monster':'id res ai attribute x scale pabody type','monster_res':'id speed ATKdistance imagescale',
       'exp':'lv exp'}
    for t,keys in fields.items():
        data=records(c,t)
        write(target/'tables'/(t+'.json'),data)
        rows=[{k:r.get(k,r.get(k+' ')) for k in keys.split()} for r in data]
        assert all(value is not None for row in rows for value in row.values()), t
        write(kit/'data'/(t+'.json'),rows)
    audit=json.loads((out/'apkAudit.json').read_text())
    write(kit/'provenance.json',{k:audit[k] for k in ('sha256','database','headerPolicy','summary')})
    write(kit/'asset-index.json',[r for r in audit['catalog'] if r['path'].startswith('assets/')])

if __name__=='__main__':
    analyze()
    with zipfile.ZipFile(apk) as z:
        facts(z)
        assets(z)
        code(z)
