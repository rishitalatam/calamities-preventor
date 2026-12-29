import React, {useMemo, useRef, useState} from 'react';
import {Plus, Search, Store, Trash2, Upload, X} from 'lucide-react';
import {PageHeaderBox} from '../components/HeaderBox';
import {MediaImage} from '../components/MediaImage';
import {useEcoShield} from '../context/EcoShieldContext';
import {
  MARKETPLACE_CATEGORIES,
  type MarketplaceCategory,
  type MarketplaceListing,
} from '../types';
import {prepareImageFile} from '../utils/image';
import {formatShortDate, formatWeight} from '../utils/risk';

export function MarketplacePage() {
  const {listings, addListing, toggleListingStatus, deleteListing, settings} = useEcoShield();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MarketplaceCategory>('ALL');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>('Plastic');
  const [quantityKg, setQuantityKg] = useState('120');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [reuseRecommendations, setReuseRecommendations] = useState('');
  const [condition, setCondition] = useState<MarketplaceListing['condition']>('Clean & sorted');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.reuseRecommendations.toLowerCase().includes(q)
      );
    });
  }, [listings, categoryFilter, search]);

  const totalAvailableKg = useMemo(
    () =>
      listings
        .filter((l) => l.status === 'Available')
        .reduce((sum, l) => sum + l.quantityKg, 0),
    [listings],
  );

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const prepared = await prepareImageFile(file, 900, 0.78);
      setImageUrl(prepared.dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const resetForm = () => {
    setTitle('');
    setCategory('Plastic');
    setQuantityKg('120');
    setLocation('');
    setDescription('');
    setReuseRecommendations('');
    setCondition('Clean & sorted');
    setImageUrl(null);
    setFormError(null);
  };

  const handleCreateSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (title.trim().length < 4) {
      setFormError('Enter a clear material title.');
      return;
    }
    if (location.trim().length < 3) {
      setFormError('Provide a pickup or recovery yard location.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Add a short description of material quality and sorting.');
      return;
    }
    if (reuseRecommendations.trim().length < 6) {
      setFormError('Include at least one reuse or recycling recommendation.');
      return;
    }

    addListing({
      title,
      category,
      quantityKg: Math.max(1, Number(quantityKg) || 10),
      location,
      description,
      reuseRecommendations,
      imageUrl,
      contactName: settings.citizenName,
      condition,
    });
    resetForm();
    setShowCreateModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="lime"
        icon={Store}
        eyebrow="Circular Material Exchange"
        title="Recycling Marketplace"
        subtitle={
          <>
            Prototype exchange connecting community collection centers with recyclers and makers.
            Currently{' '}
            <strong className="font-mono font-semibold tabular-nums text-[#ecfccb]">
              {formatWeight(totalAvailableKg, settings.defaultUnit)}
            </strong>{' '}
            marked available.
          </>
        }
        right={
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#173612] bg-[#bef264] hover:bg-[#aee84c] rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Prototype Listing
          </button>
        }
      />

      {/* Category Tabs + Search */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 ecoshield-glass-tabs rounded-xl overflow-x-auto"
          role="tablist"
          aria-label="Filter materials"
        >
          {(['ALL', ...MARKETPLACE_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'ecoshield-glass-tab-active text-[#10231c]'
                    : 'text-[#425a51] hover:text-[#10231c]'
                }`}
              >
                {cat === 'ALL' ? 'All materials' : cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full xl:w-72">
          <Search className="w-4 h-4 text-[#647a71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search listings..."
            className="w-full pl-9 pr-3 py-2 text-sm ecoshield-glass border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
          />
        </div>
      </div>

      {/* Listings Grid */}
      {filtered.length === 0 ? (
        <div className="ecoshield-glass border rounded-xl p-10 text-center text-sm text-[#647a71]">
          No material listings match your filter. Add a new prototype listing to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-[#dce4df] rounded-xl overflow-hidden flex flex-col ecoshield-card ecoshield-card-hover"
            >
              <div className="aspect-[4/3] bg-[#e8f0ec] overflow-hidden">
                <MediaImage
                  src={item.imageUrl}
                  alt={item.title}
                  fallbackLabel={item.category}
                />
              </div>

              <div className="p-5 flex-1 flex flex-col space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#059669]">
                    {item.category} · {item.condition}
                  </span>
                  <span
                    className={`font-semibold ${
                      item.status === 'Available' ? 'text-[#047857]' : 'text-[#b45309]'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold text-[#10231c]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#647a71] mt-0.5">{item.location}</p>
                </div>

                <p className="text-sm text-[#425a51] leading-relaxed">{item.description}</p>

                <div className="ecoshield-glass-soft border rounded-lg p-3 text-xs">
                  <p className="font-semibold text-[#155d45]">Reuse Recommendations</p>
                  <p className="text-[#425a51] mt-0.5 leading-relaxed">
                    {item.reuseRecommendations}
                  </p>
                </div>

                <div className="mt-auto pt-3 border-t border-[#eef3f0] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#10231c] tabular-nums">
                      {formatWeight(item.quantityKg, settings.defaultUnit)}
                    </p>
                    <p className="text-[11px] text-[#647a71]">
                      {formatShortDate(item.createdAt)}
                      {settings.showDemoLabels && item.isDemo ? ' · Demo' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleListingStatus(item.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        item.status === 'Available'
                          ? 'bg-[#0a3326] text-white hover:bg-[#0f4735]'
                          : 'bg-[#eef3f0] text-[#425a51] hover:bg-[#dfe9e3]'
                      }`}
                    >
                      {item.status === 'Available' ? 'Reserve lot' : 'Mark available'}
                    </button>
                    {!item.isDemo && (
                      <button
                        type="button"
                        onClick={() => deleteListing(item.id)}
                        className="p-1.5 text-[#647a71] hover:text-[#b91c1c] rounded-md"
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Prototype Listing Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#062118]/50"
          role="dialog"
          aria-modal="true"
          aria-label="New prototype recycling listing"
        >
          <div className="ecoshield-glass-modal rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#edf7e2] via-[#f4fbf0] to-[#fafdf7] border-b border-[#d0e6bb]">
              <h3 className="font-display text-lg font-semibold text-[#365314]">
                Add Prototype Listing
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
                className="p-1.5 text-[#4f6834] hover:text-[#365314] rounded-md"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="mkt-title" className="block text-xs font-medium text-[#425a51] mb-1">
                  Listing title
                </label>
                <input
                  id="mkt-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Sorted HDPE detergent containers"
                  className="w-full px-3 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mkt-cat" className="block text-xs font-medium text-[#425a51] mb-1">
                    Material category
                  </label>
                  <select
                    id="mkt-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#dce4df] rounded-lg"
                  >
                    {MARKETPLACE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="mkt-qty" className="block text-xs font-medium text-[#425a51] mb-1">
                    Quantity (kg)
                  </label>
                  <input
                    id="mkt-qty"
                    type="number"
                    min={1}
                    value={quantityKg}
                    onChange={(e) => setQuantityKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#dce4df] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mkt-loc" className="block text-xs font-medium text-[#425a51] mb-1">
                    Collection location
                  </label>
                  <input
                    id="mkt-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Neighborhood depot"
                    className="w-full px-3 py-2 text-sm border border-[#dce4df] rounded-lg"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="mkt-cond" className="block text-xs font-medium text-[#425a51] mb-1">
                    Condition
                  </label>
                  <select
                    id="mkt-cond"
                    value={condition}
                    onChange={(e) =>
                      setCondition(e.target.value as MarketplaceListing['condition'])
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#dce4df] rounded-lg"
                  >
                    <option value="Clean & sorted">Clean &amp; sorted</option>
                    <option value="Rinsed, unsorted">Rinsed, unsorted</option>
                    <option value="Mixed batch">Mixed batch</option>
                    <option value="Components intact">Components intact</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="mkt-desc" className="block text-xs font-medium text-[#425a51] mb-1">
                  Description
                </label>
                <textarea
                  id="mkt-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe preparation, color sorting, or packaging..."
                  className="w-full px-3 py-2 text-sm border border-[#dce4df] rounded-lg"
                  required
                />
              </div>

              <div>
                <label htmlFor="mkt-reuse" className="block text-xs font-medium text-[#425a51] mb-1">
                  Reuse recommendations
                </label>
                <textarea
                  id="mkt-reuse"
                  rows={2}
                  value={reuseRecommendations}
                  onChange={(e) => setReuseRecommendations(e.target.value)}
                  placeholder="e.g., Molding pellets, local workshop packaging, pulping..."
                  className="w-full px-3 py-2 text-sm border border-[#dce4df] rounded-lg"
                  required
                />
              </div>

              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageChange}
                  className="hidden"
                />
                {imageUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={imageUrl}
                      alt="Listing preview"
                      className="w-20 h-16 rounded-md object-cover border border-[#dce4df]"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl(null)}
                      className="text-xs text-[#b91c1c] hover:underline"
                    >
                      Remove photo
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#425a51] bg-[#f8fbf9] border border-dashed border-[#c5d6cd] hover:border-[#059669] rounded-lg"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#059669]" />
                    Attach photo (optional)
                  </button>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#425a51] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] rounded-lg"
                >
                  Publish Prototype Listing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
