import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { usePlanner } from '../context/PlannerContext';
import type { Category } from '../types';

const PASTEL_OPTIONS = [
  '#93C5FD',
  '#7DD3FC',
  '#F9A8D4',
  '#C4B5FD',
  '#FDA4AF',
  '#86EFAC',
  '#FDE68A',
  '#FED7AA',
  '#CBD5E1',
];

export function CategoriesPage() {
  const { categories, createCategory, updateCategory, deleteCategory } = usePlanner();

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#93C5FD');
  const [newKind, setNewKind] = useState<'work' | 'lunch' | 'break'>('work');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#93C5FD');
  const [editKind, setEditKind] = useState<'work' | 'lunch' | 'break'>('work');
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!newName.trim()) return;
    try {
      await createCategory({ name: newName.trim(), color: newColor, kind: newKind });
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category');
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setEditKind(cat.kind);
    setError(null);
  };

  const saveEdit = async (id: string) => {
    setError(null);
    try {
      await updateCategory(id, { name: editName.trim(), color: editColor, kind: editKind });
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update category');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError(null);
    try {
      await deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete category');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-3xl bg-white border border-sky-100 shadow-sm p-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Task Categories</h1>
        <p className="text-sm text-slate-500 mt-1">
          Customize pastel colors and categories for your subjects, coding, breaks, and lunch blocks.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleCreate(e)} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="new-cat-name" className="block text-xs font-bold text-slate-700 mb-1">
              New Category Name
            </label>
            <input
              id="new-cat-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Mathematics"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="new-cat-kind" className="block text-xs font-bold text-slate-700 mb-1">
              Session Type
            </label>
            <select
              id="new-cat-kind"
              value={newKind}
              onChange={(e) => setNewKind(e.target.value as 'work' | 'lunch' | 'break')}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
            >
              <option value="work">Study / Work</option>
              <option value="lunch">Lunch</option>
              <option value="break">Break</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="new-cat-color" className="block text-xs font-bold text-slate-700 mb-1">
              Color
            </label>
            <div className="flex items-center gap-2">
              <input
                id="new-cat-color"
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="w-10 h-10 rounded-xl border border-slate-200 p-0.5 cursor-pointer"
              />
              <span className="text-xs font-mono text-slate-500">{newColor}</span>
            </div>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3B9AE1] hover:bg-[#2B86D6] text-white text-sm font-bold transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
          </div>
        </form>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {PASTEL_OPTIONS.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Use pastel ${hex}`}
              onClick={() => setNewColor(hex)}
              className={`w-6 h-6 rounded-full border-2 ${
                newColor.toUpperCase() === hex ? 'border-slate-800 scale-110' : 'border-white shadow-xs'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {/* Category List */}
      <div className="rounded-3xl bg-white border border-sky-100 shadow-sm p-6">
        <h2 className="text-base font-extrabold text-slate-800 mb-4">Your Categories</h2>
        <ul className="divide-y divide-slate-100">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;
            return (
              <li key={cat.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                {isEditing ? (
                  <div className="flex flex-wrap items-center gap-2.5 flex-1">
                    <input
                      type="color"
                      aria-label="Edit category color"
                      value={editColor}
                      onChange={(e) => setEditColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-200 p-0.5"
                    />
                    <input
                      type="text"
                      aria-label="Edit category name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    />
                    <select
                      aria-label="Edit category type"
                      value={editKind}
                      onChange={(e) => setEditKind(e.target.value as 'work' | 'lunch' | 'break')}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                    >
                      <option value="work">Study / Work</option>
                      <option value="lunch">Lunch</option>
                      <option value="break">Break</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void saveEdit(cat.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
                      aria-label="Cancel editing"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <span
                        className="w-6 h-6 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div>
                        <p className="text-sm font-bold text-slate-800">{cat.name}</p>
                        <p className="text-xs text-slate-500">
                          Type: {cat.kind} • {cat.taskCount} {cat.taskCount === 1 ? 'task' : 'tasks'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={cat.taskCount > 0}
                        title={
                          cat.taskCount > 0
                            ? 'Only unused categories can be deleted'
                            : 'Delete category'
                        }
                        onClick={() => setDeleteTarget(cat)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete Category"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
