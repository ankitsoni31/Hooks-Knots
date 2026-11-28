import { useState, useEffect, useRef } from 'react';
import {
    type InstagramPost,
    createInstagramPost,
    updateInstagramPost,
    resolveInstagramImageUrl,
} from '../../services/instagramService';
import { Upload, Image as ImageIcon } from 'lucide-react';

interface Props {
    post?: InstagramPost | null;
    nextOrder: number;
    onClose: () => void;
    onSuccess: () => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function InstagramPostForm({ post, nextOrder, onClose, onSuccess }: Props) {
    const [caption, setCaption] = useState('');
    const [postUrl, setPostUrl] = useState('https://instagram.com/hooksxknots');
    const [imageUrlInput, setImageUrlInput] = useState('');
    const [likes, setLikes] = useState('0');
    const [displayOrder, setDisplayOrder] = useState(String(nextOrder));
    const [isActive, setIsActive] = useState(true);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (post) {
            setCaption(post.caption || '');
            setPostUrl(post.post_url || 'https://instagram.com/hooksxknots');
            setImageUrlInput(
                post.image_url?.startsWith('http://') || post.image_url?.startsWith('https://')
                    ? post.image_url
                    : ''
            );
            setLikes(String(post.likes ?? 0));
            setDisplayOrder(String(post.display_order ?? 0));
            setIsActive(Boolean(post.is_active));
            setSelectedFile(null);
        } else {
            setCaption('');
            setPostUrl('https://instagram.com/hooksxknots');
            setImageUrlInput('');
            setLikes('0');
            setDisplayOrder(String(nextOrder));
            setIsActive(true);
            setSelectedFile(null);
        }
    }, [post, nextOrder]);

    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl(null);
            return;
        }
        const objectUrl = URL.createObjectURL(selectedFile);
        setPreviewUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [selectedFile]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
            setError('Please select a valid image file (JPEG, PNG, or WEBP).');
            e.target.value = '';
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            setError('Image size must be 5MB or less.');
            e.target.value = '';
            return;
        }
        setError('');
        setSelectedFile(file);
    };

    const displayedPreview =
        previewUrl ||
        (imageUrlInput.trim() ? imageUrlInput.trim() : resolveInstagramImageUrl(post?.image_url));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!post && !selectedFile && !imageUrlInput.trim()) {
            setError('Please upload an image or provide an image URL.');
            return;
        }

        setLoading(true);
        try {
            const formData = new FormData();
            formData.append('caption', caption.trim());
            formData.append('post_url', postUrl.trim() || 'https://instagram.com/hooksxknots');
            formData.append('likes', String(Math.max(0, parseInt(likes, 10) || 0)));
            formData.append('display_order', String(Math.max(0, parseInt(displayOrder, 10) || 0)));
            formData.append('is_active', String(isActive));

            if (selectedFile) {
                formData.append('image', selectedFile);
            } else if (imageUrlInput.trim()) {
                formData.append('image_url', imageUrlInput.trim());
            }

            if (post) {
                await updateInstagramPost(post.id, formData);
            } else {
                await createInstagramPost(formData);
            }
            onSuccess();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to save Instagram post');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="modal-backdrop"
            style={{
                position: 'fixed',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 50,
                padding: '16px',
            }}
        >
            <div className="card" style={{ width: '100%', maxWidth: '540px', maxHeight: '90vh', overflowY: 'auto' }}>
                <h2 style={{ marginTop: 0, marginBottom: '20px' }}>
                    {post ? 'Edit Instagram Post' : 'Add Instagram Post'}
                </h2>

                {error && (
                    <div
                        style={{
                            color: '#ef4444',
                            marginBottom: '16px',
                            padding: '12px',
                            background: '#fef2f2',
                            borderRadius: '6px',
                            fontSize: '0.875rem',
                        }}
                    >
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Gallery Photo</label>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '16px',
                                padding: '12px',
                                borderRadius: 'var(--radius-md)',
                                border: '1px dashed var(--border-color)',
                                backgroundColor: 'var(--bg-root)',
                            }}
                        >
                            <div
                                style={{
                                    width: '84px',
                                    height: '84px',
                                    flexShrink: 0,
                                    borderRadius: '10px',
                                    overflow: 'hidden',
                                    border: '1px solid var(--border-color)',
                                    backgroundColor: 'var(--bg-surface)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--text-muted)',
                                }}
                            >
                                {displayedPreview ? (
                                    <img
                                        src={displayedPreview}
                                        alt={caption || 'Instagram post preview'}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                ) : (
                                    <ImageIcon size={28} />
                                )}
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="btn btn-outline"
                                        style={{ padding: '6px 12px', fontSize: '0.8125rem' }}
                                    >
                                        <Upload size={14} />
                                        {displayedPreview ? 'Change Photo' : 'Upload Photo'}
                                    </button>
                                </div>
                                <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                                    {selectedFile ? selectedFile.name : 'JPEG, PNG, or WEBP up to 5MB'}
                                </span>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/jpeg,image/jpg,image/png,image/webp"
                                    onChange={handleFileChange}
                                    style={{ display: 'none' }}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Or External Image URL (optional)</label>
                        <input
                            type="url"
                            placeholder="https://..."
                            value={imageUrlInput}
                            onChange={(e) => {
                                setImageUrlInput(e.target.value);
                                if (e.target.value.trim()) setSelectedFile(null);
                            }}
                            className="form-input"
                        />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Instagram Post / Reel Link</label>
                        <input
                            type="url"
                            placeholder="https://instagram.com/p/..."
                            value={postUrl}
                            onChange={(e) => setPostUrl(e.target.value)}
                            className="form-input"
                        />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Caption / Alt Text</label>
                        <input
                            type="text"
                            maxLength={255}
                            placeholder="e.g. Handcrafted pink rose bouquet"
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            className="form-input"
                        />
                    </div>

                    <div className="admin-grid-2">
                        <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Likes Count</label>
                            <input
                                type="number"
                                min="0"
                                value={likes}
                                onChange={(e) => setLikes(e.target.value)}
                                className="form-input"
                            />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Display Order</label>
                            <input
                                type="number"
                                min="0"
                                value={displayOrder}
                                onChange={(e) => setDisplayOrder(e.target.value)}
                                className="form-input"
                            />
                        </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Status</label>
                        <select
                            value={isActive ? 'active' : 'inactive'}
                            onChange={(e) => setIsActive(e.target.value === 'active')}
                            className="form-input"
                        >
                            <option value="active">Active (Visible on Storefront)</option>
                            <option value="inactive">Inactive (Hidden)</option>
                        </select>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                        <button type="button" onClick={onClose} disabled={loading} className="btn btn-outline">
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} className="btn btn-primary">
                            {loading ? 'Saving...' : 'Save Post'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
