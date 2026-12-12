import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const rulesPath = path.resolve(process.cwd(), 'firebase/firestore.rules');
const indexesPath = path.resolve(process.cwd(), 'firebase/firestore.indexes.json');

const rules = fs.readFileSync(rulesPath, 'utf8');
const indexesJson = JSON.parse(fs.readFileSync(indexesPath, 'utf8')) as {
  indexes: Array<{
    collectionGroup: string;
    queryScope: string;
    fields: Array<{ fieldPath: string; order: string }>;
  }>;
};

describe('Firestore Security Rules static invariants', () => {
  it('authorizes collectionGroup(members) queries safely scoped to the user', () => {
    expect(rules).toContain('match /{path=**}/members/{memberUid}');
  });

  it('restricts platformRole mutations exclusively to isSuperAdmin()', () => {
    expect(rules).toContain('allow update: if isSuperAdmin()');
    expect(rules).toContain('request.resource.data.platformRole == resource.data.platformRole');
  });

  it('prevents unauthenticated reads on raw passports and uses sanitized publicPassports instead', () => {
    expect(rules).not.toContain("allow read: if resource.data.publicVisibility == 'PUBLIC'");
    expect(rules).toContain('match /publicPassports/{passportNumber}');
    expect(rules).toContain('request.resource.data.keys().hasOnly([');
  });

  it('enforces append-only custody events, un-updatable public passport events, and immutable auditLogs', () => {
    const appendOnlyMatches = rules.match(/allow update, delete: if false;/g) ?? [];
    expect(appendOnlyMatches.length).toBeGreaterThanOrEqual(2);
    expect(rules).toContain('allow update: if false;');
  });

  it('restricts auditLogs creation to own uid and member organisationId', () => {
    expect(rules).toContain('request.resource.data.organisationId == null');
    expect(rules).toContain('isOrgMember(request.resource.data.organisationId)');
  });
});

describe('Firestore composite indexes completeness', () => {
  it('defines all 20 required composite indexes including COLLECTION_GROUP members', () => {
    expect(indexesJson.indexes).toHaveLength(20);

    const hasMembersGroupIndex = indexesJson.indexes.some(
      (idx) =>
        idx.collectionGroup === 'members' &&
        idx.queryScope === 'COLLECTION_GROUP' &&
        idx.fields[0]?.fieldPath === 'uid' &&
        idx.fields[1]?.fieldPath === 'membershipStatus',
    );
    expect(hasMembersGroupIndex).toBe(true);

    const hasPublicListingsIndex = indexesJson.indexes.some(
      (idx) =>
        idx.collectionGroup === 'listings' &&
        idx.fields.length === 2 &&
        idx.fields[0]?.fieldPath === 'status' &&
        idx.fields[1]?.fieldPath === 'publishedAt',
    );
    expect(hasPublicListingsIndex).toBe(true);
  });
});
