import { useState, useEffect, useRef } from 'react';
import {
    type Category,
    createCategory,
    updateCategory,
    resolveCategoryImageUrl,
} from '../../services/categoryService';
import { Upload, Trash2, Image as ImageIcon } from 'lucide-react';

interface Props {
    category?: Category | null;
    onClose: () => void;
    onSuccess: () => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function CategoryForm({ category, onClose, onSuccess }: Props) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [status, setStatus] = useState<'active' | 'inactive'>('active');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [removeImage, setRemoveImage] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (category) {
            setName(category.name);
            setDescription(category.description || '');
            setStatus(category.status);
            setSelectedFile(null);
            setRemoveImage(false);
        } else {
            setName('');
            setDescription('');
            setStatus('active');
            setSelectedFile(null);
            setRemoveImage(false);
        }
    }, [category]);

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
        setRemoveImage(false);
    };

    const handleRemoveImage = () => {
        setSelectedFile(null);
        setRemoveImage(true);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const displayedImageUrl =
        previewUrl || (!removeImage ? resolveCategoryImageUrl(category?.image_url) : null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const formData = new FormData();
            formData.append('name', name.trim());
            formData.append('description', description);
            formData.append('status', status);
            if (selectedFile) {
                formData.append('image', selectedFile);
            } else if (category && removeImage) {
                formData.append('remove_image', 'true');
            }

            if (category) {
                await updateCategory(category.id, formData);
            } else {
                await createCategory(formData);
            }
            onSuccess();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Something went wrong');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '16px' }}>
            <div className="card" style={{ width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
                <h2 style={{ marginTop: 0, marginBottom: '20px' }}>{category ? 'Edit Category' : 'Add Category'}</h2>
                
                {error && <div style={{ color: '#ef4444', marginBottom: '16px', padding: '12px', background: '#fef2f2', borderRadius: '6px', fontSize: '0.875rem' }}>{error}</div>}
                
                <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Category Image</label>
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
                                    width: '76px',
                                    height: '76px',
                                    flexShrink: 0,
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    border: '1px solid var(--border-color)',
                                    backgroundColor: 'var(--bg-surface)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--text-muted)',
                                }}
                            >
                                {displayedImageUrl ? (
                                    <img
                                        src={displayedImageUrl}
                                        alt={name || 'Category preview'}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                ) : (
                                    <ImageIcon size={26} />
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
                                        {displayedImageUrl ? 'Change Image' : 'Upload Image'}
                                    </button>
                                    {displayedImageUrl && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveImage}
                                            className="btn btn-outline"
                                            style={{ padding: '6px 10px', fontSize: '0.8125rem', color: 'var(--danger)' }}
                                        >
                                            <Trash2 size={14} />
                                            Remove
                                        </button>
                                    )}
                                </div>
                                <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                                    {selectedFile
                                        ? selectedFile.name
                                        : 'JPEG, PNG, or WEBP up to 5MB'}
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
                        <label className="form-label">Name</label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="form-input"
                        />
                    </div>
                    
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Description</label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="form-input"
                        />
                    </div>
                    
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Status</label>
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value as any)}
                            className="form-input"
                        >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                        <button type="button" onClick={onClose} disabled={loading} className="btn btn-outline">Cancel</button>
                        <button type="submit" disabled={loading} className="btn btn-primary">
                            {loading ? 'Saving...' : 'Save Category'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
