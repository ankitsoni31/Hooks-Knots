import { useState, useEffect } from 'react';
import {
    type InstagramPost,
    fetchInstagramPosts,
    deleteInstagramPost,
    resolveInstagramImageUrl,
} from '../services/instagramService';
import { InstagramPostForm } from '../components/forms/InstagramPostForm';
import { Edit2, Trash2, ExternalLink, Heart, Image as ImageIcon } from 'lucide-react';

export default function InstagramPage() {
    const [posts, setPosts] = useState<InstagramPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingPost, setEditingPost] = useState<InstagramPost | null>(null);

    const loadPosts = async () => {
        try {
            setLoading(true);
            setError('');
            const data = await fetchInstagramPosts();
            setPosts(data);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load Instagram gallery posts');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPosts();
    }, []);

    const handleDelete = async (post: InstagramPost) => {
        if (!confirm(`Delete this Instagram gallery post${post.caption ? ` ("${post.caption}")` : ''}?`)) return;
        try {
            await deleteInstagramPost(post.id);
            loadPosts();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to delete Instagram post');
        }
    };

    const nextOrder =
        posts.length > 0 ? Math.max(...posts.map((p) => p.display_order || 0)) + 1 : 1;

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h1 className="text-xl font-semibold m-0">Instagram Gallery</h1>
                    <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: 4 }}>
                        Manage photos, links, and order shown in the storefront Instagram Gallery section.
                    </p>
                </div>
                <button
                    onClick={() => {
                        setEditingPost(null);
                        setIsFormOpen(true);
                    }}
                    className="btn btn-primary"
                >
                    + Add Post
                </button>
            </div>

            {error && <div style={{ color: '#ef4444', marginBottom: '16px' }}>{error}</div>}

            {/* Mobile Cards */}
            <div className="admin-mobile-only">
                {loading ? (
                    <div className="card" style={{ textAlign: 'center' }}>Loading...</div>
                ) : posts.length === 0 ? (
                    <div className="card text-muted" style={{ textAlign: 'center' }}>
                        No Instagram posts yet. Click &ldquo;+ Add Post&rdquo; to publish photos.
                    </div>
                ) : (
                    posts.map((post) => {
                        const imgSrc = resolveInstagramImageUrl(post.image_url);
                        return (
                            <div key={post.id} className="card" style={{ padding: '14px', display: 'grid', gap: '12px' }}>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                    {imgSrc ? (
                                        <img
                                            src={imgSrc}
                                            alt={post.caption || `Instagram post ${post.id}`}
                                            style={{
                                                display: 'block',
                                                width: '56px',
                                                height: '56px',
                                                flexShrink: 0,
                                                objectFit: 'cover',
                                                borderRadius: '8px',
                                                border: '1px solid var(--border-color)',
                                            }}
                                        />
                                    ) : (
                                        <div
                                            style={{
                                                width: '56px',
                                                height: '56px',
                                                flexShrink: 0,
                                                background: 'var(--bg-root)',
                                                borderRadius: '8px',
                                                border: '1px solid var(--border-color)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: 'var(--text-muted)',
                                            }}
                                        >
                                            <ImageIcon size={18} />
                                        </div>
                                    )}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div className="admin-wrap-row" style={{ alignItems: 'center' }}>
                                            <div className="font-semibold" style={{ fontSize: '0.9rem' }}>
                                                {post.caption || `Gallery Post #${post.id}`}
                                            </div>
                                            <span className={`badge ${post.is_active ? 'badge-success' : 'badge-neutral'}`}>
                                                {post.is_active ? 'Active' : 'Hidden'}
                                            </span>
                                        </div>
                                        {post.post_url && (
                                            <a
                                                href={post.post_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{
                                                    fontSize: '12px',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                    marginTop: '4px',
                                                    overflowWrap: 'anywhere',
                                                }}
                                            >
                                                {post.post_url}
                                                <ExternalLink size={12} style={{ flexShrink: 0 }} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }} className="text-muted">
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        <Heart size={14} color="#ec4899" /> {post.likes} likes
                                    </span>
                                    <span>Order #{post.display_order}</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                                    <button
                                        onClick={() => {
                                            setEditingPost(post);
                                            setIsFormOpen(true);
                                        }}
                                        className="btn btn-outline"
                                        style={{ padding: '6px 10px', fontSize: '12px', color: '#3b82f6' }}
                                    >
                                        <Edit2 size={15} /> Edit
                                    </button>
                                    <button
                                        onClick={() => handleDelete(post)}
                                        className="btn btn-outline"
                                        style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}
                                    >
                                        <Trash2 size={15} /> Delete
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Desktop Table */}
            <div className="table-container admin-desktop-only">
                <table className="table table-compact">
                    <thead>
                        <tr>
                            <th>Photo</th>
                            <th>Caption &amp; Link</th>
                            <th>Likes</th>
                            <th>Order</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={6} style={{ textAlign: 'center' }}>
                                    Loading...
                                </td>
                            </tr>
                        ) : posts.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ textAlign: 'center' }} className="text-muted">
                                    No Instagram posts yet. Click &ldquo;+ Add Post&rdquo; to publish photos.
                                </td>
                            </tr>
                        ) : (
                            posts.map((post) => {
                                const imgSrc = resolveInstagramImageUrl(post.image_url);
                                return (
                                    <tr key={post.id}>
                                        <td>
                                            {imgSrc ? (
                                                <img
                                                    src={imgSrc}
                                                    alt={post.caption || `Instagram post ${post.id}`}
                                                    style={{
                                                        display: 'block',
                                                        width: '52px',
                                                        height: '52px',
                                                        objectFit: 'cover',
                                                        borderRadius: '8px',
                                                        border: '1px solid var(--border-color)',
                                                    }}
                                                />
                                            ) : (
                                                <div
                                                    style={{
                                                        width: '52px',
                                                        height: '52px',
                                                        background: 'var(--bg-root)',
                                                        borderRadius: '8px',
                                                        border: '1px solid var(--border-color)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        color: 'var(--text-muted)',
                                                    }}
                                                >
                                                    <ImageIcon size={18} />
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            <div className="font-semibold">
                                                {post.caption || `Gallery Post #${post.id}`}
                                            </div>
                                            {post.post_url && (
                                                <a
                                                    href={post.post_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{
                                                        fontSize: '12px',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px',
                                                        marginTop: '2px',
                                                    }}
                                                >
                                                    {post.post_url}
                                                    <ExternalLink size={12} />
                                                </a>
                                            )}
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                <Heart size={14} color="#ec4899" />
                                                {post.likes}
                                            </span>
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>#{post.display_order}</td>
                                        <td>
                                            <span
                                                className={`badge ${post.is_active ? 'badge-success' : 'badge-neutral'}`}
                                            >
                                                {post.is_active ? 'Active' : 'Hidden'}
                                            </span>
                                        </td>
                                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                            <button
                                                onClick={() => {
                                                    setEditingPost(post);
                                                    setIsFormOpen(true);
                                                }}
                                                style={{ color: '#3b82f6', cursor: 'pointer', marginRight: '12px' }}
                                                title="Edit"
                                            >
                                                <Edit2 size={18} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(post)}
                                                style={{ color: 'var(--danger)', cursor: 'pointer' }}
                                                title="Delete"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {isFormOpen && (
                <InstagramPostForm
                    post={editingPost}
                    nextOrder={nextOrder}
                    onClose={() => setIsFormOpen(false)}
                    onSuccess={() => {
                        setIsFormOpen(false);
                        loadPosts();
                    }}
                />
            )}
        </div>
    );
}
