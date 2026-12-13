import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { SUPPORTED_FILE_TYPES } from "@/config/taskTypes";
import { useAction } from "@/hooks/useAction";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { uploadFile } from "@/services/file.service";
import { cx } from "@/utils/classNames";
import "./FileUploader.css";

const ACCEPT = SUPPORTED_FILE_TYPES.map((t) => `.${t}`).join(",") + ",.jpeg";

/** Drag & drop uploader. Matching names become new versions of the same file. */
export function FileUploader({ context, compact, label = "Drop files or click to upload" }) {
  const user = useRequiredUser();
  const run = useAction();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (list) => {
    if (!list) return;
    Array.from(list).forEach((file) => {
      const previewable = file.type.startsWith("image/") || file.type.startsWith("video/");
      run(
        () => uploadFile(user.id, { ...context, name: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)), previewUrl: previewable ? URL.createObjectURL(file) : null }),
        `Uploaded ${file.name}`,
      );
    });
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div
      className={cx("uploader", compact && "uploader--compact", dragging && "is-dragging")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <button type="button" className="uploader__button" onClick={() => inputRef.current?.click()}>
        <UploadCloud size={compact ? 16 : 20} aria-hidden />
        <span className="uploader__label">{label}</span>
        {!compact && <span className="uploader__types">{SUPPORTED_FILE_TYPES.join(" · ").toUpperCase()}</span>}
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
