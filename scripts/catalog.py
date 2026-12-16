"""Read only the user-provided 6.1.6 Android package. Nothing from it is executed."""
import hashlib, json, sqlite3, zipfile
from pathlib import Path

apk = Path('raw_apk/league-of-stickman-free-6-1-6.apk')
source = 'assets/lol/lol.png'
out = Path('src/data')
def write(path, value):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf8')

def database(z):
    db = sqlite3.connect(':memory:')
    db.deserialize(z.read(source))
    db.execute('PRAGMA trusted_schema=OFF')
    db.execute('PRAGMA query_only=ON')
    db.text_factory = lambda b: b.decode('utf8', errors='replace')
    db.row_factory = sqlite3.Row
    assert db.execute("PRAGMA quick_check").fetchone()[0] == 'ok'
    return db

def records(c, table):
    return [dict(r) for r in c.execute(f'SELECT * FROM [{table}] WHERE CAST(serial AS INTEGER)>2 ORDER BY CAST(serial AS INTEGER)')]

def analyze():
    if not apk.is_file():
        raise SystemExit(f'Missing required input {apk}')
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    with zipfile.ZipFile(apk) as z:
        assert z.testzip() is None
        c = database(z)
        byname = {k:records(c,k) for k in ['roleinfo','attack','mission','map','monster','monster_res','monster_group','exp','mission_chapters']}
        def one(table, id):
            rows=[r for r in byname[table] if r['id']==id]
            assert len(rows)==1,(table,id,len(rows))
            return rows[0]
        def skills(id):
            result=[r for r in byname['attack'] if r['roleid']==id and r['attack_name'] in ('Q1','W1','E1','R1')]
            assert len({r['attack_name'] for r in result})==4 and len(result)==4
            return result
        roster = [{'role':r, 'attacks':[a for a in byname['attack'] if a['roleid']==r['id']]} for r in byname['roleinfo']]
        stage=one('mission','70005')
        groups=[one('monster_group',g) for g in stage['trigger1'].split(';') if g]
        boss=one('monster',stage['icon'])
        assert boss['id'] in groups[-1]['monster'].split(';') and boss['type']=='3'
        provenance={'sourceApk':apk.name,'sha256':digest,'database':source,'headerPolicy':'Omit descriptor rows serial 1 and 2 for these tables. Preserve raw field values and ID suffixes.'}
        index=[{'path':i.filename,'bytes':i.file_size,'crc32':f'{i.CRC:08x}'} for i in z.infolist()]
        audit={**provenance,'summary':{'totalEntries':len(index),'assetEntries':sum(i['path'].startswith('assets/') for i in index),
               'tables':{t:len(data) for t,data in byname.items()}},'roster':roster,'catalog':index}
        def hero(id):
            role=one('roleinfo',id)
            localization=c.execute('SELECT en, viet FROM language WHERE key=?',(role['name'],)).fetchone()
            basic=next(r for r in byname['attack'] if r['attack_name']=='A1' and r['roleid']==id)
            resource=one('monster_res',id)
            ranged='ashe_ice' in resource['thrrow'] and int(basic['distance'])>500
            if not ranged: assert resource['thrrow']=='garen_R'
            return dict(role=role, displayName=localization['en'],vi=localization['viet'],
                skills=skills(id),basic=basic,resource=resource,
                archetype='ranged' if ranged else 'melee',weapon='bow' if ranged else 'sword',
                inference='Presentation assigned from basic attack reach and resource family. Weapon mesh names are not database fields.')
        blueprint={**provenance,'heroes':[hero(id) for id in ('1001','1005')],
            'mission':stage,'map':one('map',stage['map']),'waves':groups,
            'boss':{'evidence':'Mission icon matches the type 3 final group member and bundled role animation ID.',
                'monster':boss,'resource':one('monster_res',boss['res']),'skills':skills(boss['res'])},
            'progression':byname['exp']}
        write(out/'apkAudit.json',audit)
        write(out/'verticalSlice.json',blueprint)
        # Public build only needs the stage actors. Leave source tables and all art private.
        write(out/"roster.json",{"heroes":[{"id":h["role"]["id"], **{k:h[k] for k in ("displayName","archetype","weapon")}} for h in blueprint["heroes"]]})
        print(json.dumps(audit['summary']))
if __name__=='__main__': analyze()
