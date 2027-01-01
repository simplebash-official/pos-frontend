/** Why, by whom and when a repair or print job was deleted; only a deleted job has one. */
export interface JobDeletion {
  reason: string;
  deletedByName: string;
  deletedAt: string;
}

export interface DeleteJobInput {
  reason: string;
  /** The advance money the person saw staying held; the server refuses when it holds another sum. */
  heldAdvanceCents: number;
}
