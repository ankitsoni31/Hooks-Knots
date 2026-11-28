import { useState, useEffect } from 'react';
import { Product, fetchProducts, deleteProduct } from '../services/productService';
import { Category, fetchCategories } from '../services/categoryService';
import { resolveAdminAssetUrl } from '../services/api';
import { ProductForm } from '../components/forms/ProductForm';
import { ProductImagesModal } from '../components/forms/ProductImagesModal';
import { Edit2, Archive, Star, Image as ImageIcon } from 'lucide-react';

export default function ProductsPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    
    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [status, setStatus] = useState('');
    
    // Pagination
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);

    const [isImageModalOpen, setIsImageModalOpen] = useState(false);
    const [imageProduct, setImageProduct] = useState<Product | null>(null);

    const loadProducts = async () => {
        try {
            setLoading(true);
            const data = await fetchProducts({
                page,
                limit: 10,
                search: searchTerm || undefined,
                category_id: categoryId || undefined,
                status: status || undefined
            });
            setProducts(data.items);
            setTotalPages(data.pagination.totalPages);
        } catch (err: any) {
            console.error('Failed to load products');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories().then(setCategories).catch(() => {});
    }, []);

    useEffect(() => {
        loadProducts();
    }, [page, searchTerm, categoryId, status]);

    const handleArchive = async (id: number, name: string) => {
        if (!confirm(`Are you sure you want to archive/delete "${name}"?`)) return;
        try {
            await deleteProduct(id);
            loadProducts();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to delete product');
        }
    };

    const openCreateForm = () => {
        setEditingProduct(null);
        setIsFormOpen(true);
    };

    const openEditForm = (prod: Product) => {
        setEditingProduct(prod);
        setIsFormOpen(true);
    };

    const openImageModal = (prod: Product) => {
        setImageProduct(prod);
        setIsImageModalOpen(true);
    };

    const getStockBadge = (stock: number) => {
        if (stock === 0) return <span style={{ color: '#dc2626', fontWeight: 600 }}>Out of Stock</span>;
        if (stock <= 5) return <span style={{ color: '#d97706', fontWeight: 600 }}>Low Stock ({stock})</span>;
        return <span style={{ color: '#16a34a' }}>In Stock ({stock})</span>;
    };

    const getProductThumbUrl = (prod: Product) => {
        const imgPath = prod.images?.find((i) => i.is_primary)?.file_path || prod.images?.[0]?.file_path;
        return resolveAdminAssetUrl(imgPath);
    };

    return (
        <div>
            <div className="admin-page-header">
                <h1 className="text-xl font-semibold m-0">Products</h1>
                <button onClick={openCreateForm} className="btn btn-primary">
                    + Add Product
                </button>
            </div>

            <div className="admin-filter-bar">
                <input 
                    type="text" 
                    placeholder="Search products..." 
                    value={searchTerm}
                    onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
                    className="form-input admin-filter-input"
                />
                <select 
                    value={categoryId} 
                    onChange={e => { setCategoryId(e.target.value); setPage(1); }}
                    className="form-input admin-filter-select"
                >
                    <option value="">All Categories</option>
                    {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </select>
                <select 
                    value={status} 
                    onChange={e => { setStatus(e.target.value); setPage(1); }}
                    className="form-input admin-filter-select"
                >
                    <option value="">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                </select>
            </div>

            {/* Mobile Card List */}
            <div className="admin-mobile-only">
                {loading ? (
                    <div className="card" style={{ textAlign: 'center' }}>Loading...</div>
                ) : products.length === 0 ? (
                    <div className="card text-muted" style={{ textAlign: 'center' }}>No products found.</div>
                ) : (
                    products.map(prod => {
                        const thumbUrl = getProductThumbUrl(prod);
                        return (
                            <div key={prod.id} className="card" style={{ padding: '14px', display: 'grid', gap: '12px' }}>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                    {thumbUrl ? (
                                        <img
                                            src={thumbUrl}
                                            alt={prod.name}
                                            style={{ display: 'block', width: '56px', height: '56px', flexShrink: 0, objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border-color)' }}
                                        />
                                    ) : (
                                        <div style={{ width: '56px', height: '56px', flexShrink: 0, background: 'var(--bg-root)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '11px' }}>
                                            No Img
                                        </div>
                                    )}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                            <div className="font-semibold" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', lineHeight: 1.3 }}>
                                                <span>{prod.name}</span>
                                                {prod.featured && <Star size={14} color="#f59e0b" fill="#f59e0b" />}
                                            </div>
                                            <span className={`badge ${prod.status === 'active' ? 'badge-success' : 'badge-neutral'}`} style={{ flexShrink: 0 }}>
                                                {prod.status.charAt(0).toUpperCase() + prod.status.slice(1)}
                                            </span>
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                                            {prod.category_name || 'Uncategorized'} · {prod.sku || 'No SKU'}
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid var(--border-color)', fontSize: '14px' }}>
                                    <div>
                                        {prod.discount_price ? (
                                            <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '6px' }}>
                                                <span className="font-semibold">₹{prod.discount_price}</span>
                                                <del className="text-muted" style={{ fontSize: '12px' }}>₹{prod.price}</del>
                                            </span>
                                        ) : (
                                            <span className="font-semibold">₹{prod.price}</span>
                                        )}
                                    </div>
                                    <div>{getStockBadge(prod.stock)}</div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                                    <button
                                        type="button"
                                        onClick={() => openImageModal(prod)}
                                        className="btn btn-outline"
                                        style={{ padding: '6px 8px', fontSize: '12px', color: '#8b5cf6' }}
                                    >
                                        <ImageIcon size={15} /> Images
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openEditForm(prod)}
                                        className="btn btn-outline"
                                        style={{ padding: '6px 8px', fontSize: '12px', color: '#3b82f6' }}
                                    >
                                        <Edit2 size={15} /> Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleArchive(prod.id, prod.name)}
                                        className="btn btn-outline"
                                        style={{ padding: '6px 8px', fontSize: '12px', color: 'var(--danger)' }}
                                    >
                                        <Archive size={15} /> Archive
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
                            <th style={{ width: '60px' }}>Image</th>
                            <th>Product</th>
                            <th>Category</th>
                            <th>Price</th>
                            <th>Stock</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={7} style={{ textAlign: 'center' }}>Loading...</td></tr>
                        ) : products.length === 0 ? (
                            <tr><td colSpan={7} style={{ textAlign: 'center' }} className="text-muted">No products found.</td></tr>
                        ) : (
                            products.map(prod => {
                                const thumbUrl = getProductThumbUrl(prod);
                                return (
                                <tr key={prod.id}>
                                    <td>
                                        {thumbUrl ? (
                                            <img
                                                src={thumbUrl}
                                                alt={prod.name}
                                                style={{ display: 'block', width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border-color)' }}
                                            />
                                        ) : (
                                            <div style={{ width: '44px', height: '44px', background: 'var(--bg-root)', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '10px' }}>
                                                No Img
                                            </div>
                                        )}
                                    </td>
                                    <td>
                                        <div className="font-semibold flex items-center gap-2">
                                            {prod.name}
                                            {prod.featured && <Star size={14} color="#f59e0b" fill="#f59e0b" />}
                                        </div>
                                        <div className="text-muted" style={{ fontSize: '12px' }}>{prod.sku || 'No SKU'}</div>
                                    </td>
                                    <td style={{ whiteSpace: 'nowrap' }}>{prod.category_name}</td>
                                    <td style={{ whiteSpace: 'nowrap' }}>
                                        {prod.discount_price ? (
                                            <div>
                                                <span className="font-semibold">₹{prod.discount_price}</span>
                                                <br />
                                                <del className="text-muted" style={{ fontSize: '12px' }}>₹{prod.price}</del>
                                            </div>
                                        ) : (
                                            <span className="font-semibold">₹{prod.price}</span>
                                        )}
                                    </td>
                                    <td style={{ fontSize: '14px', whiteSpace: 'nowrap' }}>
                                        {getStockBadge(prod.stock)}
                                    </td>
                                    <td style={{ whiteSpace: 'nowrap' }}>
                                        <span className={`badge ${prod.status === 'active' ? 'badge-success' : 'badge-neutral'}`}>
                                            {prod.status.charAt(0).toUpperCase() + prod.status.slice(1)}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
                                            <button onClick={() => openImageModal(prod)} style={{ color: '#8b5cf6', cursor: 'pointer' }} title="Manage Images">
                                                <ImageIcon size={18} />
                                            </button>
                                            <button onClick={() => openEditForm(prod)} style={{ color: '#3b82f6', cursor: 'pointer' }} title="Edit">
                                                <Edit2 size={18} />
                                            </button>
                                            <button onClick={() => handleArchive(prod.id, prod.name)} style={{ color: 'var(--danger)', cursor: 'pointer' }} title="Archive/Delete">
                                                <Archive size={18} />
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

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-4">
                    <button 
                        disabled={page === 1} 
                        onClick={() => setPage(p => p - 1)}
                        className="btn btn-outline"
                        style={{ cursor: page === 1 ? 'not-allowed' : 'pointer' }}
                    >
                        Previous
                    </button>
                    <span className="badge badge-neutral" style={{ padding: '8px 12px', fontSize: '0.875rem' }}>
                        Page {page} of {totalPages}
                    </span>
                    <button 
                        disabled={page === totalPages} 
                        onClick={() => setPage(p => p + 1)}
                        className="btn btn-outline"
                        style={{ cursor: page === totalPages ? 'not-allowed' : 'pointer' }}
                    >
                        Next
                    </button>
                </div>
            )}

            {isFormOpen && (
                <ProductForm 
                    product={editingProduct}
                    onClose={() => setIsFormOpen(false)}
                    onSuccess={() => {
                        setIsFormOpen(false);
                        loadProducts();
                    }}
                />
            )}

            {isImageModalOpen && imageProduct && (
                <ProductImagesModal 
                    product={imageProduct}
                    onClose={() => setIsImageModalOpen(false)}
                />
            )}
        </div>
    );
}
