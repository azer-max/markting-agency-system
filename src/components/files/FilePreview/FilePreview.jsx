import { Download, FileArchive, FileImage, FileText, FileVideo, Figma, Layers, PenTool } from "lucide-react";
import { getSignedUrl } from "@/services/file.service";
import { formatFileSize } from "@/utils/format";
import { Badge } from "@/components/ui/Badge/Badge";
import "./FilePreview.css";

const KIND_ICON = {
  psd: Layers,
  ai: PenTool,
  fig: Figma,
  png: FileImage,
  jpg: FileImage,
  svg: FileImage,
  mp4: FileVideo,
  mov: FileVideo,
  pdf: FileText,
  zip: FileArchive,
  docx: FileText,
};

export const fileIcon = (kind) => KIND_ICON[kind] ?? FileText;

/** Renders an inline preview for images/video uploaded this session, otherwise a typed tile. */
export function FilePreview({ file, version, height = 220 }) {
  const v = version ?? file.versions[file.versions.length - 1];
  const Icon = fileIcon(file.kind);
  const isImage = ["png", "jpg", "svg"].includes(file.kind);
  const isVideo = ["mp4", "mov"].includes(file.kind);

  return (
    <figure className="file-preview">
      <div className="file-preview__stage" style={{ height }}>
        {v?.previewUrl && isImage ? (
          <img src={v.previewUrl} alt={`${file.name} ${v.label}`} loading="lazy" />
        ) : v?.previewUrl && isVideo ? (
          <video src={v.previewUrl} controls preload="metadata" aria-label={`${file.name} ${v.label}`} />
        ) : (
          <div className="file-preview__placeholder" data-kind={file.kind}>
            <Icon size={36} aria-hidden />
            <span className="mono">.{file.kind}</span>
          </div>
        )}
      </div>
      <figcaption className="file-preview__caption">
        <span className="file-preview__name truncate">{file.name}</span>
        {v && <Badge tone={v.label === "final" || file.isFinal ? "success" : "primary"}>{v.label}</Badge>}
        {v && <span className="subtle">{formatFileSize(v.sizeKb)}</span>}
        {v && (
          <a
            className="file-preview__download"
            href={getSignedUrl(file.id, v.id)}
            onClick={(e) => e.preventDefault()}
            title="Signed download link (expires in 5 minutes)"
            aria-label={`Download ${file.name}`}
          >
            <Download size={14} />
          </a>
        )}
      </figcaption>
    </figure>
  );
}
