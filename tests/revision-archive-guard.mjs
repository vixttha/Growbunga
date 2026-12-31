import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {motionRoles,motionSources,motionRevisions,motionSourceForRole} from '../src/characters/motion-foundation.ts';

// Independent, exact approval receipt. Extend only after a role's individual
// review and preservation proof; never accept whatever the live registry contains.
export const receipt=JSON.parse(readFileSync(new URL('./fixtures/animation-revision-receipt.json',import.meta.url),'utf8'));
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function assertRevisionArchive(roles=motionRoles,sources=motionSources,revisions=motionRevisions,resolve=motionSourceForRole){
    assert.equal(digest(sources),receipt.sourceArchiveSha256,'immutable source archive');
    assert.equal(digest(roles),receipt.roleRegistrySha256,'immutable role registry');
    assert.deepEqual(Object.keys(revisions).sort(),Object.keys(receipt.revisions).sort(),'exact approved revision IDs');
    for(const [id,role] of Object.entries(roles)){
        if(Object.hasOwn(receipt.revisions,id)){
            const expected=receipt.revisions[id],actual=revisions[id];
            assert.equal(actual.version,expected.version,id+' version');
            assert.equal(actual.originalSource,expected.originalSource,id+' archived source');
            assert.equal(role.source,expected.originalSource,id+' registry mapping');
            assert.equal(digest(actual.keys),expected.sha256,id+' exact approved keys');
            assert.equal(resolve(id),actual.keys,id+' active source identity');
        }else{
            assert.equal(resolve(id),sources[role.source],id+' unchanged source identity');
        }
    }
}
