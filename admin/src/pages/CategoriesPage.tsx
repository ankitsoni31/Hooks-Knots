import { useState, useEffect } from 'react';
import {
    type Category,
    fetchCategories,
    deleteCategory,
    resolveCategoryImageUrl,
} from '../services/categoryService';
import { CategoryForm } from '../components/forms/CategoryForm';
import { Edit2, Trash2, Image as ImageIcon } from 'lucide-react';

export default function CategoriesPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);

    const loadCategories = async () => {
        try {
            setLoading(true);
            const data = await fetchCategories();
            setCategories(data);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load categories');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCategories();
    }, []);

    const handleDelete = async (id: number, name: string) => {
        if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
        try {
            await deleteCategory(id);
            loadCategories();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to delete category');
        }
    };

    const openCreateForm = () => {
        setEditingCategory(null);
        setIsFormOpen(true);
    };

    const openEditForm = (cat: Category) => {
        setEditingCategory(cat);
        setIsFormOpen(true);
    };

    const filteredCategories = categories.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()));

    return (
        <div>
            <div className="admin-page-header">
                <h1 className="text-xl font-semibold m-0">Categories</h1>
                <button onClick={openCreateForm} className="btn btn-primary">
                    + Add Category
                </button>
            </div>

            {error && <div style={{ color: '#ef4444', marginBottom: '16px' }}>{error}</div>}

            <div className="admin-filter-bar">
                <input 
                    type="text" 
                    placeholder="Search categories..." 
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="form-input admin-filter-input"
                />
            </div>

            {/* Mobile Cards */}
            <div className="admin-mobile-only">
                {loading ? (
                    <div className="card" style={{ textAlign: 'center' }}>Loading...</div>
                ) : filteredCategories.length === 0 ? (
                    <div className="card text-muted" style={{ textAlign: 'center' }}>No categories found.</div>
                ) : (
                    filteredCategories.map(cat => {
                        const imgSrc = resolveCategoryImageUrl(cat.image_url);
                        return (
                            <div key={cat.id} className="card" style={{ padding: '14px', display: 'grid', gap: '12px' }}>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                    {imgSrc ? (
                                        <img
                                            src={imgSrc}
                                            alt={cat.name}
                                            style={{ display: 'block', width: '52px', height: '52px', flexShrink: 0, objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border-color)' }}
                                        />
                                    ) : (
                                        <div style={{ width: '52px', height: '52px', flexShrink: 0, background: 'var(--bg-root)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                                            <ImageIcon size={18} />
                                        </div>
                                    )}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div className="admin-wrap-row" style={{ alignItems: 'center' }}>
                                            <div className="font-semibold">{cat.name}</div>
                                            <span className={`badge ${cat.status === 'active' ? 'badge-success' : 'badge-neutral'}`}>
                                                {cat.status.charAt(0).toUpperCase() + cat.status.slice(1)}
                                            </span>
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '12px', marginTop: '2px' }}>/{cat.slug}</div>
                                    </div>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                                    <button onClick={() => openEditForm(cat)} className="btn btn-outline" style={{ padding: '6px 10px', fontSize: '12px', color: '#3b82f6' }}>
                                        <Edit2 size={15} /> Edit
                                    </button>
                                    <button onClick={() => handleDelete(cat.id, cat.name)} className="btn btn-outline" style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}>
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
                            <th>Image</th>
                            <th>Name</th>
                            <th>Slug</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={5} style={{ textAlign: 'center' }}>Loading...</td></tr>
                        ) : filteredCategories.length === 0 ? (
                            <tr><td colSpan={5} style={{ textAlign: 'center' }} className="text-muted">No categories found.</td></tr>
                        ) : (
                            filteredCategories.map(cat => {
                                const imgSrc = resolveCategoryImageUrl(cat.image_url);
                                return (
                                <tr key={cat.id}>
                                    <td>
                                        {imgSrc ? (
                                            <img
                                                src={imgSrc}
                                                alt={cat.name}
                                                style={{ display: 'block', width: '48px', height: '48px', objectFit: 'cover', objectPosition: 'center', borderRadius: '6px', border: '1px solid var(--border-color)' }}
                                            />
                                        ) : (
                                            <div style={{ width: '48px', height: '48px', background: 'var(--bg-root)', borderRadius: '6px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                                                <ImageIcon size={18} />
                                            </div>
                                        )}
                                    </td>
                                    <td className="font-semibold">{cat.name}</td>
                                    <td className="text-muted">{cat.slug}</td>
                                    <td>
                                        <span className={`badge ${cat.status === 'active' ? 'badge-success' : 'badge-neutral'}`}>
                                            {cat.status.charAt(0).toUpperCase() + cat.status.slice(1)}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
                                            <button onClick={() => openEditForm(cat)} style={{ color: '#3b82f6', cursor: 'pointer' }} title="Edit">
                                                <Edit2 size={18} />
                                            </button>
                                            <button onClick={() => handleDelete(cat.id, cat.name)} style={{ color: 'var(--danger)', cursor: 'pointer' }} title="Delete">
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {isFormOpen && (
                <CategoryForm 
                    category={editingCategory}
                    onClose={() => setIsFormOpen(false)}
                    onSuccess={() => {
                        setIsFormOpen(false);
                        loadCategories();
                    }}
                />
            )}
        </div>
    );
}
