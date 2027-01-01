import { useEffect, useState } from 'react';
import { toggleIdInList } from '../core/engagement';
import { SEED_VIDEO_COMMENTS } from '../core/seedData';
import type { VideoComment } from '../core/types';

const STORAGE_KEY = 'nexora_viewer_engagement_v1';

interface ViewerEngagementState {
  likedIds: string[];
  savedIds: string[];
  likedCommentIds: string[];
  subscribedCreatorUids: string[];
  comments: VideoComment[];
}

function getDefaultState(): ViewerEngagementState {
  return {
    likedIds: [],
    savedIds: [],
    likedCommentIds: [],
    subscribedCreatorUids: [],
    comments: SEED_VIDEO_COMMENTS,
  };
}

function loadState(): ViewerEngagementState {
  if (typeof window === 'undefined') return getDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<ViewerEngagementState>;
    return {
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      likedCommentIds: Array.isArray(parsed.likedCommentIds) ? parsed.likedCommentIds : [],
      subscribedCreatorUids: Array.isArray(parsed.subscribedCreatorUids) ? parsed.subscribedCreatorUids : [],
      comments: Array.isArray(parsed.comments) && parsed.comments.length > 0 ? parsed.comments : SEED_VIDEO_COMMENTS,
    };
  } catch {
    return getDefaultState();
  }
}

export function useViewerEngagement() {
  const [state, setState] = useState<ViewerEngagementState>(loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted preview sessions
    }
  }, [state]);

  function toggleLike(mediaId: string) {
    setState((prev) => ({ ...prev, likedIds: toggleIdInList(prev.likedIds, mediaId) }));
  }

  function toggleSave(mediaId: string) {
    setState((prev) => ({ ...prev, savedIds: toggleIdInList(prev.savedIds, mediaId) }));
  }

  function toggleSubscribe(creatorUid: string) {
    setState((prev) => ({
      ...prev,
      subscribedCreatorUids: toggleIdInList(prev.subscribedCreatorUids, creatorUid),
    }));
  }

  function toggleCommentLike(commentId: string) {
    setState((prev) => {
      const wasLiked = prev.likedCommentIds.includes(commentId);
      return {
        ...prev,
        likedCommentIds: toggleIdInList(prev.likedCommentIds, commentId),
        comments: prev.comments.map((c) =>
          c.id === commentId ? { ...c, likes: Math.max(0, c.likes + (wasLiked ? -1 : 1)) } : c,
        ),
      };
    });
  }

  function addComment(mediaId: string, authorName: string, text: string) {
    const entry: VideoComment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      mediaId,
      authorName: authorName.trim() || 'NEXORA Viewer',
      text: text.trim(),
      likes: 0,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, comments: [entry, ...prev.comments] }));
    return entry;
  }

  return {
    likedIds: state.likedIds,
    savedIds: state.savedIds,
    likedCommentIds: state.likedCommentIds,
    subscribedCreatorUids: state.subscribedCreatorUids,
    comments: state.comments,
    toggleLike,
    toggleSave,
    toggleSubscribe,
    toggleCommentLike,
    addComment,
  };
}
