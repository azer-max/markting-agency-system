import { PERMISSIONS as P } from "@/config/permissions";
import { SUPPORTED_FILE_TYPES } from "@/config/taskTypes";
import { DomainError, ForbiddenError, ValidationError } from "@/lib/errors";
import { createId, createToken } from "@/utils/id";
import { logActivity } from "./activity.service";
import { authorize, can, nameOf } from "./auth.service";
import { repos } from "./repositories";

const MAX_UPLOAD_KB = 2 * 1024 * 1024; // 2 GB

export function fileKindOf(name) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const normalized = ext === "jpeg" ? "jpg" : ext === "figma" ? "fig" : ext;
  return SUPPORTED_FILE_TYPES.includes(normalized) ? normalized : null;
}

/** Strips version suffixes so "design-v2.png" versions "design.png". */
const baseName = (name) => name.toLowerCase().replace(/[-_ ]?(v\d+|final|wip)(?=\.[^.]+$)/i, "");

/** Validates type & size, then stores a new file or a new version of an existing one. */
export function uploadFile(actorId, input) {
  authorize(actorId, P.FILES_UPLOAD);
  const kind = fileKindOf(input.name);
  if (!kind) throw new ValidationError(`Unsupported file type. Allowed: ${SUPPORTED_FILE_TYPES.join(", ").toUpperCase()}.`);
  if (input.sizeKb > MAX_UPLOAD_KB) throw new ValidationError("File exceeds the 2 GB upload limit.");
  if (!repos.clients.get(input.clientId)) throw new ValidationError("Choose a client for this file.");
  const task = input.taskId ? repos.tasks.get(input.taskId) : null;
  if (input.taskId && task?.clientId !== input.clientId) throw new ForbiddenError("This task belongs to a different client.");
  if (task ? task.assigneeId !== actorId && !can(actorId, P.TASKS_MANAGE) : !can(actorId, P.TASKS_MANAGE)) {
    throw new ForbiddenError("Only the assignee or a task manager can upload files here.");
  }

  const existing = input.replaceFileId
    ? repos.files.get(input.replaceFileId)
    : repos.files.list().find((f) => f.taskId && f.taskId === input.taskId && f.kind === kind && baseName(f.name) === baseName(input.name));
  if (existing && existing.clientId !== input.clientId) throw new ForbiddenError("That file belongs to a different client.");

  const now = new Date().toISOString();
  if (existing) {
    const version = existing.versions.length + 1;
    const updated = repos.files.update(existing.id, {
      versions: [
        ...existing.versions,
        {
          id: createId("fv"),
          version,
          label: `v${version}`,
          sizeKb: input.sizeKb,
          uploadedById: actorId,
          uploadedAt: now,
          note: input.note ?? "",
          previewUrl: input.previewUrl ?? null,
        },
      ],
      isFinal: false,
    });
    logActivity({
      actorId,
      action: "file.version",
      entityType: "file",
      entityId: existing.id,
      clientId: existing.clientId,
      summary: `${nameOf(actorId)} uploaded v${version} of ${existing.name}`,
    });
    return updated;
  }

  const created = repos.files.insert({
    name: input.name,
    kind,
    clientId: input.clientId,
    projectId: input.projectId,
    taskId: input.taskId,
    category: input.category,
    isFinal: false,
    versions: [
      { id: createId("fv"), version: 1, label: "v1", sizeKb: input.sizeKb, uploadedById: actorId, uploadedAt: now, note: input.note ?? "", previewUrl: input.previewUrl ?? null },
    ],
  });
  logActivity({ actorId, action: "file.uploaded", entityType: "file", entityId: created.id, clientId: created.clientId, summary: `${nameOf(actorId)} uploaded ${created.name}` });
  return created;
}

export function markFileFinal(actorId, fileId) {
  authorize(actorId, P.FILES_UPLOAD);
  const file = repos.files.get(fileId);
  if (!file) throw new DomainError("File not found.");
  const last = file.versions[file.versions.length - 1];
  repos.files.update(fileId, { isFinal: true, versions: file.versions.map((v) => (v.id === last.id ? { ...v, label: "final" } : v)) });
  logActivity({ actorId, action: "file.final", entityType: "file", entityId: fileId, clientId: file.clientId, summary: `${nameOf(actorId)} marked ${file.name} as final` });
}

/**
 * Short-lived signed URL. In production the storage service (S3/GCS) signs it;
 * access is checked against the user's client/project permissions first.
 */
export function getSignedUrl(fileId, versionId, ttlSeconds = 300) {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/files/${fileId}/${versionId}?expires=${expires}&signature=${createToken()}`;
}
