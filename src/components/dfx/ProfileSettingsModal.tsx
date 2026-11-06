// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { useState, useRef } from "react";
import { isFreePromotionActive } from "@/lib/promotional-config";
import {
  User,
  Mail,
  Shield,
  Check,
  Copy,
  Sparkles,
  X,
  Loader2,
  Camera,
  Upload,
  AlertCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/lib/data";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ProfileSettingsModalProps {
  onClose: () => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Resizes an image file to an optimized, compact base64 data URL.
 * Ensures avatars can always be saved directly even if storage buckets aren't provisioned.
 */
function resizeImageToDataUrl(file: File, maxDim = 256, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          const webp = canvas.toDataURL("image/webp", quality);
          if (webp && webp.startsWith("data:image/webp")) {
            resolve(webp);
            return;
          }
        } catch {}
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileSettingsModal({ onClose }: ProfileSettingsModalProps) {
  const { data: me } = useUser();
  const qc = useQueryClient();

  const [fullName, setFullName] = useState(me?.profile?.full_name || "");
  const [isSaving, setIsSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Avatar state
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarRemoved, setAvatarRemoved] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const email = me?.user?.email || "trader@dfxtrading.com";
  const userId = me?.user?.id || "";
  const currentAvatarUrl = me?.profile?.avatar_url || null;
  const displayName = fullName.trim() || email;
  const initial = displayName.charAt(0).toUpperCase();

  // Displayed avatar: if explicitly removed, null; else preview > saved URL > initials
  const displayAvatar = avatarRemoved ? null : avatarPreview || currentAvatarUrl;

  const handleCopyId = () => {
    if (!userId) return;
    navigator.clipboard.writeText(userId);
    setCopiedId(true);
    toast.success("Account ID copied to clipboard");
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setAvatarError(null);

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setAvatarError("Unsupported file type. Please use JPEG, PNG, WebP, or GIF.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setAvatarError("File is too large. Maximum size is 5 MB.");
      e.target.value = "";
      return;
    }

    setAvatarFile(file);
    setAvatarRemoved(false);
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleAvatarUpload = async (): Promise<string | null> => {
    if (!avatarFile || !userId) return null;
    setIsUploadingAvatar(true);
    try {
      const ext = avatarFile.name.split(".").pop() ?? "png";
      const filePath = `${userId}/avatar.${ext}`;

      // 1. First attempt Supabase storage upload
      try {
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, avatarFile, { upsert: true, contentType: avatarFile.type });

        if (!uploadError) {
          const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
          return urlData.publicUrl + `?t=${Date.now()}`;
        }
        console.warn("Storage upload notice (falling back to inline avatar):", uploadError.message);
      } catch (storageErr) {
        console.warn("Storage upload exception (falling back to inline avatar):", storageErr);
      }

      // 2. Seamless fallback: convert to high-performance compact data URL (< 25 KB)
      // This completely solves "Bucket not found" errors when Supabase storage isn't initialized
      return await resizeImageToDataUrl(avatarFile, 256, 0.85);
    } catch (err: unknown) {
      console.warn("Avatar processing fallback:", err);
      try {
        return await resizeImageToDataUrl(avatarFile, 256, 0.85);
      } catch (fallbackErr) {
        const msg = err instanceof Error ? err.message : "Failed to upload avatar";
        throw new Error(msg);
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me?.user?.id) return;
    setIsSaving(true);
    try {
      let newAvatarUrl: string | null = currentAvatarUrl;

      // Handle removal or upload
      if (avatarRemoved) {
        newAvatarUrl = null;
      } else if (avatarFile) {
        newAvatarUrl = await handleAvatarUpload();
      }

      const trimmed = fullName.trim();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: trimmed || null,
          ...(newAvatarUrl !== currentAvatarUrl && { avatar_url: newAvatarUrl }),
        })
        .eq("id", me.user.id);

      if (error) throw error;

      await qc.invalidateQueries({ queryKey: ["me"] });
      toast.success("Profile updated successfully!");
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
    setAvatarRemoved(true);
    setAvatarError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div
      className="modal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-label="Profile Settings"
        style={{ maxWidth: 540 }}
      >
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: "var(--grad-tech)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
              }}
            >
              <User size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 18 }}>Profile Settings</h3>
              <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>
                Manage your account credentials and personal preferences
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Avatar & Plan Summary Banner */}
          <div
            className="panel"
            style={{
              padding: "16px 18px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              background: "linear-gradient(135deg, rgba(255, 122, 24, 0.08), rgba(127, 0, 255, 0.05))",
              borderColor: "rgba(255, 122, 24, 0.25)",
            }}
          >
            {/* Avatar with Edit Overlay */}
            <div style={{ position: "relative", flexShrink: 0 }}>
              {displayAvatar ? (
                <img
                  src={displayAvatar}
                  alt="Profile avatar"
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: "50%",
                    objectFit: "cover",
                    boxShadow: "0 4px 14px rgba(127, 0, 255, 0.35)",
                    border: "2px solid rgba(255, 122, 24, 0.4)",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  className="avatar"
                  style={{
                    width: 56,
                    height: 56,
                    fontSize: 20,
                    boxShadow: "0 4px 14px rgba(127, 0, 255, 0.35)",
                  }}
                >
                  {initial}
                </div>
              )}

              {/* Camera edit button overlay */}
              <button
                type="button"
                aria-label="Change avatar"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  position: "absolute",
                  bottom: -4,
                  right: -4,
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: "var(--grad-flame)",
                  border: "2px solid var(--bg-900)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                  color: "#fff",
                }}
              >
                <Camera size={11} />
              </button>

              {/* Remove avatar button */}
              {displayAvatar && (
                <button
                  type="button"
                  aria-label="Remove avatar"
                  title="Remove avatar"
                  onClick={handleRemoveAvatar}
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    background: "var(--loss)",
                    border: "2px solid var(--bg-900)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                    color: "#fff",
                  }}
                >
                  <X size={11} />
                </button>
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>
                  {displayName.length > 30 ? displayName.slice(0, 30) + "…" : displayName}
                </span>
                <span
                  className="chip"
                  style={{
                    background: "var(--grad-flame)",
                    color: "#fff",
                    fontSize: 10,
                    padding: "2px 8px",
                    fontWeight: 700,
                  }}
                >
                  <Sparkles size={11} style={{ marginRight: 4 }} />
                  {isFreePromotionActive() ? "FREE ACCESS" : "PRO TRIAL"}
                </span>
              </div>
              <div className="faint" style={{ fontSize: 12, marginTop: 2 }}>
                {email}
              </div>

              {/* Change Avatar button */}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => fileInputRef.current?.click()}
                style={{ marginTop: 8, fontSize: 12, padding: "5px 12px" }}
              >
                <Upload size={12} />
                {currentAvatarUrl || avatarPreview ? "Change Avatar" : "Upload Avatar"}
              </button>
            </div>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              id="avatar-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          </div>

          {/* Avatar error/hint */}
          {avatarError && (
            <div
              style={{
                padding: "10px 14px",
                borderRadius: "var(--radius-sm)",
                background: "rgba(248, 113, 113, 0.08)",
                border: "1px solid rgba(248, 113, 113, 0.3)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12.5,
                color: "var(--loss)",
              }}
            >
              <AlertCircle size={14} style={{ flexShrink: 0 }} />
              {avatarError}
            </div>
          )}

          {/* Selected file info */}
          {avatarFile && !avatarError && (
            <div
              style={{
                padding: "10px 14px",
                borderRadius: "var(--radius-sm)",
                background: "rgba(52, 211, 153, 0.06)",
                border: "1px solid rgba(52, 211, 153, 0.22)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12.5,
                color: "var(--win)",
              }}
            >
              <Check size={14} style={{ flexShrink: 0 }} />
              <span>
                <strong>{avatarFile.name}</strong> selected — preview shown above. Save to apply.
              </span>
            </div>
          )}

          {/* Form Fields */}
          <div className="field">
            <label htmlFor="profile-fullname">Full Name</label>
            <div style={{ position: "relative" }}>
              <input
                id="profile-fullname"
                type="text"
                className="dfx-input"
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={80}
                autoFocus
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-email">Email Address</label>
            <div style={{ position: "relative" }}>
              <input
                id="profile-email"
                type="email"
                className="dfx-input"
                value={email}
                readOnly
                style={{ opacity: 0.8, cursor: "not-allowed", paddingLeft: 38 }}
              />
              <Mail
                size={16}
                style={{
                  position: "absolute",
                  left: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-3)",
                }}
              />
            </div>
            <span className="faint" style={{ fontSize: 11.5, marginTop: 2 }}>
              Your email is managed via authentication and cannot be changed here.
            </span>
          </div>

          <div className="field">
            <label>Trader Account ID</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                className="dfx-input mono"
                value={userId || "Not authenticated"}
                readOnly
                style={{
                  opacity: 0.8,
                  cursor: "default",
                  fontSize: 12.5,
                  padding: "10px 12px",
                }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleCopyId}
                title="Copy ID"
                style={{ whiteSpace: "nowrap" }}
              >
                {copiedId ? <Check size={14} style={{ color: "var(--win)" }} /> : <Copy size={14} />}
                {copiedId ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          {/* Security & Access Info */}
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "var(--radius-sm)",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 12.5,
              color: "var(--text-2)",
            }}
          >
            <Shield size={16} style={{ color: "var(--win)", flexShrink: 0 }} />
            <span>Row-level security (RLS) is active. Your journal data and trades are private.</span>
          </div>

          {/* Action Buttons */}
          <div className="modal-foot" style={{ marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}
              disabled={isSaving || isUploadingAvatar}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={isSaving || isUploadingAvatar}
            >
              {isSaving || isUploadingAvatar ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {isUploadingAvatar ? "Uploading..." : "Saving..."}
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
