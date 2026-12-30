"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { customerQueryKey, useAuthStore } from "@/features/auth";
import { useNotify } from "@/hooks/useNotify";
import {
  createArticleCommentApi,
  deleteArticleCommentApi,
  fetchPublicArticleEngagement,
  upsertArticleFeedbackApi,
  voteArticleCommentApi,
  type ArticleVoteValue,
  type PublicArticleComment,
  type PublicArticleStats,
  type PublicArticleViewer,
} from "../api/publicNews.api";

interface EngagementSnapshot {
  stats: PublicArticleStats;
  viewer: PublicArticleViewer;
  comments: PublicArticleComment[];
}

interface UseArticleEngagementOptions {
  slug: string;
  locale: Locale;
  initialStats: PublicArticleStats;
  initialViewer: PublicArticleViewer;
  initialComments: PublicArticleComment[];
}

/**
 * Quản lý tập trung toàn bộ tương tác bài viết (Hữu ích / Chưa hữu ích, chấm sao 1–5, bình luận, phản hồi 1 cấp,
 * bình chọn bình luận, xóa bình luận của chính mình) qua một cache React Query duy nhất để đồng bộ tức thì giữa
 * cột trái (`NewsHelpful`) và khối `NewsEngagement`.
 */
export function useArticleEngagement({
  slug,
  locale,
  initialStats,
  initialViewer,
  initialComments,
}: UseArticleEngagementOptions) {
  const tFeedback = useTranslations("NewsPage.feedback");
  const tComments = useTranslations("NewsPage.comments");
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isAuthenticated = Boolean(user && accessToken);
  const notify = useNotify();
  const queryClient = useQueryClient();
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  const queryKey = customerQueryKey(user?.id, "article-engagement", slug, locale);

  const { data } = useQuery<EngagementSnapshot>({
    queryKey,
    queryFn: () => fetchPublicArticleEngagement(slug, locale),
    initialData: { stats: initialStats, viewer: initialViewer, comments: initialComments },
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const invalidate = () => void queryClient.invalidateQueries({ queryKey });

  const feedbackMutation = useMutation({
    mutationFn: (payload: { vote?: ArticleVoteValue | null; rating?: number | null }) =>
      upsertArticleFeedbackApi(slug, payload),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<EngagementSnapshot>(queryKey);
      if (previous) {
        let nextStats = previous.stats;
        let nextViewer = previous.viewer;

        if (payload.vote !== undefined) {
          const prevVote = previous.viewer.vote;
          const nextVote = payload.vote;
          const likeDelta = (nextVote === "LIKE" ? 1 : 0) - (prevVote === "LIKE" ? 1 : 0);
          const dislikeDelta = (nextVote === "DISLIKE" ? 1 : 0) - (prevVote === "DISLIKE" ? 1 : 0);
          nextStats = {
            ...nextStats,
            likeCount: Math.max(0, nextStats.likeCount + likeDelta),
            dislikeCount: Math.max(0, nextStats.dislikeCount + dislikeDelta),
          };
          nextViewer = { ...nextViewer, vote: nextVote };
        }

        if (payload.rating !== undefined && payload.rating !== null) {
          const prevRating = previous.viewer.rating;
          const nextRating = payload.rating;
          const countDelta = prevRating === null ? 1 : 0;
          const sumDelta = nextRating - (prevRating ?? 0);
          nextStats = {
            ...nextStats,
            ratingCount: Math.max(0, nextStats.ratingCount + countDelta),
            ratingSum: Math.max(0, nextStats.ratingSum + sumDelta),
          };
          nextViewer = { ...nextViewer, rating: nextRating };
        }

        queryClient.setQueryData<EngagementSnapshot>(queryKey, {
          ...previous,
          stats: nextStats,
          viewer: nextViewer,
        });
      }
      return { previous };
    },
    onSuccess: (res, vars) => {
      queryClient.setQueryData<EngagementSnapshot>(queryKey, (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          stats: { ...prev.stats, ...res.stats },
          viewer: { ...prev.viewer, vote: res.viewer.vote, rating: res.viewer.rating },
        };
      });
      if (vars.rating !== undefined && vars.rating !== null) {
        notify.success(tFeedback("voteThanks"));
      }
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
      notify.error(error);
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: (payload: { content: string; parentId?: string; replyToCommentId?: string }) =>
      createArticleCommentApi(slug, payload),
    onSuccess: () => {
      notify.success(tComments("submittedPending"));
      invalidate();
    },
    onError: (error) => notify.error(error),
  });

  const voteCommentMutation = useMutation({
    mutationFn: ({ commentId, vote }: { commentId: string; vote: ArticleVoteValue | null }) =>
      voteArticleCommentApi(slug, commentId, vote),
    onMutate: async ({ commentId, vote: nextVote }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<EngagementSnapshot>(queryKey);
      if (previous) {
        const prevVote = previous.viewer.commentVotes[commentId] ?? null;
        const likeDelta = (nextVote === "LIKE" ? 1 : 0) - (prevVote === "LIKE" ? 1 : 0);
        const dislikeDelta = (nextVote === "DISLIKE" ? 1 : 0) - (prevVote === "DISLIKE" ? 1 : 0);
        const nextVotes = { ...previous.viewer.commentVotes };
        if (nextVote) nextVotes[commentId] = nextVote;
        else delete nextVotes[commentId];

        const applyCounts = <T extends { id: string; likeCount: number; dislikeCount: number }>(item: T): T =>
          item.id === commentId
            ? {
                ...item,
                likeCount: Math.max(0, item.likeCount + likeDelta),
                dislikeCount: Math.max(0, item.dislikeCount + dislikeDelta),
              }
            : item;

        queryClient.setQueryData<EngagementSnapshot>(queryKey, {
          ...previous,
          viewer: { ...previous.viewer, commentVotes: nextVotes },
          comments: previous.comments.map((comment) => ({
            ...applyCounts(comment),
            replies: comment.replies.map(applyCounts),
          })),
        });
      }
      return { previous };
    },
    onSuccess: (res) => {
      queryClient.setQueryData<EngagementSnapshot>(queryKey, (prev) => {
        if (!prev) return prev;
        const nextVotes = { ...prev.viewer.commentVotes };
        if (res.vote) nextVotes[res.commentId] = res.vote;
        else delete nextVotes[res.commentId];
        const syncCounts = <T extends { id: string; likeCount: number; dislikeCount: number }>(item: T): T =>
          item.id === res.commentId ? { ...item, likeCount: res.likeCount, dislikeCount: res.dislikeCount } : item;

        return {
          ...prev,
          viewer: { ...prev.viewer, commentVotes: nextVotes },
          comments: prev.comments.map((comment) => ({
            ...syncCounts(comment),
            replies: comment.replies.map(syncCounts),
          })),
        };
      });
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
      notify.error(error);
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => deleteArticleCommentApi(slug, commentId),
    onSuccess: () => {
      notify.success(tComments("deleted"));
      invalidate();
    },
    onError: (error) => notify.error(error),
  });

  const requireSignedIn = (): boolean => {
    if (isAuthenticated) return true;
    setAuthDialogOpen(true);
    return false;
  };

  const toggleHelpfulVote = (vote: ArticleVoteValue) => {
    if (!requireSignedIn()) return;
    const nextVote = data.viewer.vote === vote ? null : vote;
    feedbackMutation.mutate({ vote: nextVote });
  };

  const rateArticle = (rating: number) => {
    if (!requireSignedIn()) return;
    if (rating < 1 || rating > 5 || data.viewer.rating === rating) return;
    feedbackMutation.mutate({ rating });
  };

  const toggleCommentVote = (commentId: string, vote: ArticleVoteValue) => {
    if (!requireSignedIn()) return;
    const current = data.viewer.commentVotes[commentId] ?? null;
    voteCommentMutation.mutate({ commentId, vote: current === vote ? null : vote });
  };

  return {
    locale,
    user,
    isAuthenticated,
    stats: data.stats,
    viewer: data.viewer,
    comments: data.comments,
    authDialogOpen,
    setAuthDialogOpen,
    requireSignedIn,
    toggleHelpfulVote,
    rateArticle,
    isVotingArticle: feedbackMutation.isPending,
    submitComment: createCommentMutation.mutateAsync,
    isSubmittingComment: createCommentMutation.isPending,
    toggleCommentVote,
    deleteComment: deleteCommentMutation.mutateAsync,
    isDeletingComment: deleteCommentMutation.isPending,
  };
}

export type ArticleEngagementController = ReturnType<typeof useArticleEngagement>;
