// Shared deployment-source error type. Bot source is retrieved from GitHub; no ZIP upload or cloud-storage store remains.
export class SourceStoreError extends Error {
  constructor(message, status = 400, code = "source_error") { super(message); this.name = "SourceStoreError"; this.status = status; this.code = code; }
}
