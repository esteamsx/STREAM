export async function resolveCommentTargetPost(db, postId) {
  const requestedId = String(postId || "");
  const requestedSnap = await db.collection("posts").doc(requestedId).get();
  if (!requestedSnap.exists) return { postId: requestedId, snapshot: requestedSnap };

  const originalId = String(requestedSnap.data()?.resharedFrom?.postId || requestedId);
  if (originalId === requestedId) return { postId: requestedId, snapshot: requestedSnap };

  const originalSnap = await db.collection("posts").doc(originalId).get();
  return { postId: originalId, snapshot: originalSnap };
}
