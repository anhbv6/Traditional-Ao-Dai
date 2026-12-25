"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Rating, RoundedStar } from "@smastrom/react-rating";
import "@smastrom/react-rating/style.css";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Loader2, MessageSquarePlus, Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_BODY_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminCheckbox,
  AdminDialog,
  AdminDialogFooter,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createStoreReviewAction, updateStoreReviewAction } from "../../actions/storeReviews.actions";
import { MAX_FEATURED_STORE_REVIEWS, type AdminStoreReview } from "../../types/storeReviews.types";

const ratingStyles = {
  itemShapes: RoundedStar,
  activeFillColor: "#C9962B",
  inactiveFillColor: "#EFE4D8",
};

interface StoreReviewEditorDialogProps {
  open: boolean;
  review: AdminStoreReview | null;
  featuredCount: number;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/** Dialog tạo đánh giá cửa hàng (Admin nhập từ phản hồi thật) hoặc chỉnh sửa / dịch EN đánh giá có sẵn */
export function StoreReviewEditorDialog({
  open,
  review,
  featuredCount,
  onOpenChange,
  onSuccess,
}: StoreReviewEditorDialogProps) {
  const t = useTranslations("AdminPage.storeReviews");
  const notify = useNotify();
  const fileRef = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(review);

  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [authorName, setAuthorName] = useState(review?.authorName ?? "");
  const [authorRole, setAuthorRole] = useState(review?.authorRole ?? "");
  const [authorRoleEn, setAuthorRoleEn] = useState(review?.authorRoleEn ?? "");
  const [authorEmail, setAuthorEmail] = useState(review?.authorEmail ?? "");
  const [rating, setRating] = useState(review?.rating ?? 5);
  const [content, setContent] = useState(review?.content ?? "");
  const [contentEn, setContentEn] = useState(review?.contentEn ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(review?.photoUrl ?? null);
  const [isApproved, setIsApproved] = useState(review ? review.status === "APPROVED" : true);
  const [isFeatured, setIsFeatured] = useState(review?.isFeatured ?? false);
  const [featuredOrder, setFeaturedOrder] = useState(String(review?.featuredOrder ?? 0));
  const [uploading, setUploading] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const featuredLimitReached = !review?.isFeatured && featuredCount >= MAX_FEATURED_STORE_REVIEWS;

  const save = useMutation({
    mutationFn: () => {
      const orderNum = Math.max(0, Math.min(99, Number.parseInt(featuredOrder, 10) || 0));
      if (review) {
        return updateStoreReviewAction({
          reviewId: review.id,
          authorName,
          authorRole,
          authorRoleEn,
          rating,
          content,
          contentEn,
          photoUrl,
          featuredOrder: orderNum,
        });
      }
      return createStoreReviewAction({
        authorName,
        authorRole,
        authorRoleEn,
        authorEmail,
        rating,
        content,
        contentEn,
        photoUrl,
        isApproved,
        isFeatured: isApproved && isFeatured,
        featuredOrder: orderNum,
      });
    },
    onSuccess: (res) => {
      if (!res.success) {
        return notify.error(res.error, isEdit ? "STORE_REVIEW_UPDATE_FAILED" : "STORE_REVIEW_CREATE_FAILED");
      }
      notify.success(t(isEdit ? "toast.updated" : "toast.created"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error(isEdit ? "STORE_REVIEW_UPDATE_FAILED" : "STORE_REVIEW_CREATE_FAILED"),
  });

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return notify.error("ONLY_IMAGE_FILES_ALLOWED");
    if (file.size > MAX_IMAGE_BYTES) return notify.error("FILE_TOO_LARGE");
    setUploading(true);
    try {
      const res = await uploadImageApi(file, "reviews");
      setPhotoUrl(res.data.url);
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setUploading(false);
    }
  };

  const nameError = showErrors && authorName.trim().length < 2 ? t("editor.errors.authorName") : undefined;
  const contentError = showErrors && content.trim().length < 10 ? t("editor.errors.content") : undefined;
  const missingEn = !contentEn.trim() || (Boolean(authorRole.trim()) && !authorRoleEn.trim());

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (authorName.trim().length < 2 || content.trim().length < 10) {
      setLang("vi");
      return;
    }
    save.mutate();
  };

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && (save.isPending || uploading)) return;
        onOpenChange(next);
      }}
      icon={isEdit ? Pencil : MessageSquarePlus}
      title={t(isEdit ? "editor.editTitle" : "editor.createTitle")}
      description={t(isEdit ? "editor.editDescription" : "editor.createDescription")}
      size="xl"
      bare
    >
      <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className={cn(ADMIN_DIALOG_BODY_CLASS, "space-y-4")}>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminTextField
                required
                label={t("editor.field.authorName")}
                value={authorName}
                onValueChange={setAuthorName}
                placeholder={t("editor.placeholder.authorName")}
                error={nameError}
                maxLength={80}
              />
              <AdminTextField
                label={t("editor.field.authorEmail")}
                type="email"
                value={authorEmail}
                onValueChange={setAuthorEmail}
                readOnly={isEdit}
                placeholder={t("editor.placeholder.authorEmail")}
              />
            </div>
            <AdminTextField
              clearable
              label={t(lang === "vi" ? "editor.field.authorRoleVi" : "editor.field.authorRoleEn")}
              hint={t("editor.hint.authorRole")}
              value={lang === "vi" ? authorRole : authorRoleEn}
              onValueChange={lang === "vi" ? setAuthorRole : setAuthorRoleEn}
              placeholder={t(lang === "vi" ? "editor.placeholder.authorRole" : "editor.placeholder.authorRoleEn")}
              maxLength={80}
              languageSelector={{
                value: lang,
                languages: ADMIN_CONTENT_LANGS,
                label: t("editor.langLabel"),
                onChange: setLang,
                missing: missingEn ? { languages: ["en"], label: t("editor.missingEn") } : undefined,
              }}
            />
          </div>

          {isEdit && (
            <AdminTextField
              label={t("editor.field.featuredOrder")}
              hint={t("editor.hint.featuredOrder")}
              type="number"
              min={0}
              max={99}
              value={featuredOrder}
              onValueChange={setFeaturedOrder}
              placeholder="0"
            />
          )}

          <AdminTextArea
            key={lang}
            required={lang === "vi"}
            label={t(lang === "vi" ? "editor.field.contentVi" : "editor.field.contentEn")}
            rows={4}
            maxLength={2000}
            showCount
            countPosition="inside"
            value={lang === "vi" ? content : contentEn}
            onChange={(event) => (lang === "vi" ? setContent : setContentEn)(event.target.value.slice(0, 2000))}
            placeholder={t(lang === "vi" ? "editor.placeholder.content" : "editor.placeholder.contentEn")}
            error={lang === "vi" ? contentError : undefined}
          />

          <div className="grid items-start gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
            <div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
              <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA]">
                {photoUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- ảnh cảm nhận khách hàng do admin tải lên, URL tùy ý */}
                    <img src={photoUrl} alt="" className="size-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotoUrl(null)}
                      aria-label={t("editor.removePhoto")}
                      className="absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full bg-white/90 text-[#3F3F46] shadow-2xs hover:text-[#09090B]"
                    >
                      <X size={13} aria-hidden />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 px-2 text-center text-xs text-[#71717A] hover:text-[#09090B]"
                  >
                    {uploading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <ImagePlus size={18} aria-hidden />}
                    <span>{uploading ? t("editor.uploading") : t("editor.uploadPhoto")}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-[#09090B]">{t("editor.field.photo")}</p>
                <p className="mt-0.5 text-xs text-[#71717A]">{t("editor.hint.photo")}</p>
                {photoUrl && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="mt-2 inline-flex h-8 cursor-pointer items-center rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#3F3F46] hover:bg-[#FAFAFA]"
                  >
                    {uploading ? t("editor.uploading") : t("editor.replacePhoto")}
                  </button>
                )}
              </div>

              {!isEdit && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#F4F4F5] pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#3F3F46] select-none">
                    <AdminCheckbox
                      checked={isApproved}
                      onChange={(next) => {
                        setIsApproved(next);
                        if (!next) setIsFeatured(false);
                      }}
                      label={t("editor.field.approveNow")}
                    />
                    <span>{t("editor.field.approveNow")}</span>
                  </label>
                  <label
                    className={cn(
                      "flex items-center gap-2 text-xs text-[#3F3F46] select-none",
                      !isApproved || featuredLimitReached ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                    )}
                    title={featuredLimitReached ? t("editor.hint.featuredLimit", { max: MAX_FEATURED_STORE_REVIEWS }) : undefined}
                  >
                    <AdminCheckbox
                      checked={isFeatured}
                      disabled={!isApproved || featuredLimitReached}
                      onChange={setIsFeatured}
                      label={t("editor.field.featureNow")}
                    />
                    <span>{t("editor.field.featureNow")}</span>
                  </label>
                </div>
              )}

            </div>
          </div>
        </div>

        <AdminDialogFooter className="gap-x-3 gap-y-3 border-t border-[#F4F4F5]">
          <div className="flex min-h-9 shrink-0 items-center">
            <Rating
              style={{ maxWidth: 135 }}
              value={rating}
              onChange={setRating}
              itemStyles={ratingStyles}
              isRequired
            />
          </div>
          <button
            type="button"
            disabled={save.isPending || uploading}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={save.isPending || uploading}
            className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {save.isPending ? t("saving") : t(isEdit ? "editor.saveEdit" : "editor.saveCreate")}
          </button>
        </AdminDialogFooter>
      </form>
    </AdminDialog>
  );
}
