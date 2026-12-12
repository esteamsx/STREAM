import test from "node:test";
import assert from "node:assert/strict";
import { resolveCommentTargetPost } from "../services/post-comment-target.js";

function fakeDb(posts) {
  const reads = [];
  return {
    reads,
    collection(name) {
      assert.equal(name, "posts");
      return {
        doc(id) {
          return {
            async get() {
              reads.push(id);
              if (!Object.hasOwn(posts, id)) return { id, exists: false, data: () => undefined };
              return { id, exists: true, data: () => posts[id] };
            },
          };
        },
      };
    },
  };
}

test("regular comment target returns the first snapshot without a duplicate post read", async () => {
  const db = fakeDb({ post1: { uid: "author1", commentsEnabled: true } });
  const result = await resolveCommentTargetPost(db, "post1");
  assert.equal(result.postId, "post1");
  assert.equal(result.snapshot.data().uid, "author1");
  assert.deepEqual(db.reads, ["post1"]);
});

test("reshared comment target reads the source and original post", async () => {
  const db = fakeDb({
    share1: { uid: "sharer", resharedFrom: { postId: "original1" } },
    original1: { uid: "author1", commentsEnabled: true },
  });
  const result = await resolveCommentTargetPost(db, "share1");
  assert.equal(result.postId, "original1");
  assert.equal(result.snapshot.data().uid, "author1");
  assert.deepEqual(db.reads, ["share1", "original1"]);
});

test("missing source post returns its missing snapshot after one read", async () => {
  const db = fakeDb({});
  const result = await resolveCommentTargetPost(db, "missing");
  assert.equal(result.postId, "missing");
  assert.equal(result.snapshot.exists, false);
  assert.deepEqual(db.reads, ["missing"]);
});
