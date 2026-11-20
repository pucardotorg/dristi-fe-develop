"use client";

import * as React from "react";
import { FileTextIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  DocumentPreviewDialog,
  DocumentThumbnailButton,
  useObjectUrl,
} from "@/components/document-preview";
import { useLocale } from "@/components/shell/locale";
import { Button } from "@/components/ui/button";
import { DocumentSlot } from "@/components/ui/document-slot";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { isAcceptedDocument } from "@/lib/uploads/accepted-document";

type BarCouncilIdFieldProps = {
  file: File | null;
  onChange: (file: File) => void;
  /** The form was sent without a file. */
  missing: boolean;
  label: string;
};

/**
 * The Bar Council ID the court checks a Bar registration number against (REG-14): a
 * JPG, PNG or PDF, previewed once chosen. A file of another kind is refused on the spot.
 */
export function BarCouncilIdField({ file, onChange, missing, label }: BarCouncilIdFieldProps) {
  const t = useTranslations();
  const { locale } = useLocale();
  const [rejected, setRejected] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const url = useObjectUrl(file);

  function choose(next: File | undefined) {
    if (!next) return;
    if (!isAcceptedDocument(next)) {
      setRejected(true);
      return;
    }
    setRejected(false);
    onChange(next);
  }

  const error = rejected
    ? t("barCouncilIdField_chooseAJpgPngOrPdf")
    : missing && !file
      ? t("barCouncilIdField_uploadYourBarCouncilId")
      : null;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel>{label}</FieldLabel>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <DocumentSlot
        status={file ? "filled" : "empty"}
        media={file && url ? "thumbnail" : "icon"}
        label={label}
        required
        filename={file?.name}
        thumbnail={
          file && url ? (
            <DocumentThumbnailButton
              file={file}
              url={url}
              locale={locale}
              onOpen={() => setPreviewOpen(true)}
              className="size-full"
            />
          ) : (
            <FileTextIcon className="size-5" aria-hidden />
          )
        }
        onChooseFile={() => inputRef.current?.click()}
        copy={{
          noFile: t("barCouncilIdField_noFileChosenYet"),
          chooseFile: t("barCouncilIdField_chooseFile"),
        }}
      />
      <div className="flex items-start justify-between gap-4">
        <FieldDescription>{t("barCouncilIdField_jpgPngOrPdfUpTo10Mb")}</FieldDescription>
        {file ? (
          <Button
            type="button"
            variant="link"
            className="h-auto shrink-0 p-0"
            onClick={() => inputRef.current?.click()}
          >
            {t("barCouncilIdField_changeFile")}
          </Button>
        ) : null}
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
      <DocumentPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        file={file}
        url={url}
        locale={locale}
      />
    </Field>
  );
}
