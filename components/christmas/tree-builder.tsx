'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { bricolage } from '@/lib/fonts';
import {
  BACKDROPS, BARE_TREE, DRAFT_KEY, ITEMS, ITEM_BY_ID, LIMITS, LOOKS, RECIPE, RIBBONS, WRAPS,
  applyLook, countKind, decodeTree, dropSoldOut, encodeTree, freeSpot, newUid, trayOf, trayRows,
  type ItemKind, type Look, type TreeState,
} from '@/lib/christmas-data';
import {
  GIFT_LIMITS, isTreeId, isTreeKey, keyFor, loadGifts, markSeen, readSeen, treeIdOf, type Gift,
} from '@/lib/christmas-gifts';
import { AddGift, GiftNote } from './gifts';
import type { TreeScene } from './tree-scene';

/** gift: someone opened the tree sent to them. add: a friend came to leave a gift. */
type Mode = 'intro' | 'edit' | 'gift' | 'add';
type Access = { tree: string; key?: string };
const TABS = [
  { id: 'look', label: 'Look', next: 'look' },
  { id: 'big', label: 'Big', next: 'big balls' },
  { id: 'small', label: 'Small', next: 'small balls' },
  { id: 'charm', label: 'Charms', next: 'charms' },
  { id: 'friend', label: 'Friend', next: 'friend' },
  { id: 'pot', label: 'Pot', next: 'pot' },
  { id: 'card', label: 'Postcard', next: 'postcard' },
  { id: 'done', label: 'Finish', next: 'finish' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const KINDS: ItemKind[] = ['big', 'small', 'charm', 'friend'];
const isKind = (t: TabId): t is ItemKind => (KINDS as string[]).includes(t);
const HINTS: Record<ItemKind, string> = {
  big: 'Heavy balls sit best near the pot.',
  small: 'Small balls go higher, near the tip.',
  charm: 'Three little surprises between the balls.',
  friend: 'One star friend, low and at the front.',
};
const WELCOME_KEY = 'slowdrip-christmas-welcome';
const WELCOME_STEPS = [
  { image: 'step-tray', title: 'Decorate a tree here', text: 'Pick from the pieces we have at the shop.' },
  { image: 'step-postcard', title: 'Book a table, or walk in', text: 'Send a booking and our team will contact you. Or come any day, 7:00 AM to 8:00 PM.' },
  { image: 'step-photo', title: 'Make it at Slow Drip', text: 'No deadline. If you need more time, we keep your tree and you come back any day to finish it.' },
];
const HINT = 'Drag a piece to move it. Drag the tree to turn it.';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a1230]';
const PRIMARY = `rounded-full bg-[#8a1230] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d0d25] ${FOCUS}`;
const SECONDARY = `rounded-full border border-[#54102a]/25 px-6 py-3.5 text-sm font-semibold text-[#54102a] transition-colors hover:border-[#54102a] ${FOCUS}`;

const thumb = (id: string) => `/asset/christmas/items/${id}.webp`;

export function TreeBuilder() {
  const [tree, setTree] = useState<TreeState>(() => applyLook(BARE_TREE, LOOKS[0]));
  const [mode, setMode] = useState<Mode>('intro');
  const [tab, setTab] = useState<TabId>('look');
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; undo?: TreeState } | null>(null);
  const [hint, setHint] = useState(true);
  const [hasDraft, setHasDraft] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [cardOpen, setCardOpen] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Gifts under the tree
  const [access, setAccess] = useState<Access | null>(null);
  const [wrapped, setWrapped] = useState(false);
  const [mine, setMine] = useState(false); // the maker looking under their own tree
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [giftState, setGiftState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [noteId, setNoteId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [inviteId, setInviteId] = useState('');

  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const tabBar = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const scene = useRef<TreeScene | null>(null);
  const treeRef = useRef(tree);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const seenKey = useRef('');
  const busy = useRef(false); // a box is on its way open
  const openWhenReady = useRef(false);
  const actions = useRef({ unwrap: () => {}, unwrapped: () => {}, tapGift: (_id: string) => {}, giftOut: (_id: string) => {}, sync: () => {} });

  const update = useCallback((next: TreeState) => {
    treeRef.current = next;
    setTree(next);
    setShareUrl('');
  }, []);

  const startEditing = useCallback((to: TabId = 'look') => {
    setMode('edit');
    setTab(to);
    setNote(null);
    setHint(true);
    // Once per phone: this is a warm-up for the real thing at the shop
    try {
      if (!localStorage.getItem(WELCOME_KEY)) { setWelcome(true); localStorage.setItem(WELCOME_KEY, '1'); }
    } catch { /* storage blocked: skip it rather than show it every time */ }
    // Wait for the panel to exist before lining the page up with it
    requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'start' }));
  }, []);

  const chooseLook = useCallback((look: Look | null) => {
    const prev = treeRef.current;
    update(look ? applyLook(prev, look) : { ...prev, items: [], garland: false });
    setSelected(null);
    setNote({ text: look ? `${look.name} is on your tree.` : 'Your tree is bare. Pick your first piece.', undo: prev });
    scene.current?.faceFront();
  }, [update]);

  // Saved drafts, gift links (#t=…) and "start with this look" links (#look=…)
  useEffect(() => {
    const readHash = (first: boolean) => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const code = hash.get('t');
      const look = LOOKS.find((l) => l.id === hash.get('look'));
      if (first && !code) {
        let draft: TreeState | null = null;
        try { draft = decodeTree(localStorage.getItem(DRAFT_KEY) ?? ''); } catch { /* storage blocked */ }
        if (draft) { update(dropSoldOut(draft)); setHasDraft(true); }
      }
      if (code) {
        const gift = decodeTree(code);
        const key = hash.get('k');
        const friend = hash.get('g');
        if (gift) {
          update(gift);
          setNote(null);
          setNoteId(null);
          setAdded(false);
          setMine(false);
          busy.current = false;
          const opened = readSeen();
          setSeen(new Set(opened));
          if (isTreeId(friend)) {
            setAccess({ tree: friend });
            setWrapped(false);
            setMode('add');
          } else {
            seenKey.current = isTreeKey(key) ? key : code.slice(0, 80);
            setAccess(null);
            if (isTreeKey(key)) treeIdOf(key).then((tree) => setAccess({ tree, key })).catch(() => { /* old browser: just the tree */ });
            setWrapped(!opened.includes(seenKey.current));
            setMode('gift');
          }
        }
        else setNote({ text: 'That tree link is incomplete. Ask for it again, or make a tree here.' });
      } else if (look) {
        chooseLook(look);
        startEditing('look');
        setNote({ text: `${look.name} is on your tree. Now change anything you like.` });
        history.replaceState(null, '', window.location.pathname);
      }
    };
    readHash(true);
    const onHash = () => readHash(false);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [update, chooseLook, startEditing]);

  useEffect(() => {
    if (mode !== 'edit') return;
    try { localStorage.setItem(DRAFT_KEY, encodeTree(tree)); } catch { /* private mode: nothing to save to */ }
  }, [tree, mode]);

  // The 3D scene loads after the page, so the words and buttons are never held up by it
  useEffect(() => {
    let gone = false;
    import('./tree-scene').then(({ TreeScene }) => {
      if (gone || !host.current) return;
      const s = new TreeScene(host.current, {
        onSelect: setSelected,
        onMove: (uid, u, a) => {
          const t = treeRef.current;
          update({ ...t, items: t.items.map((p) => (p.uid === uid ? { ...p, u, a } : p)) });
        },
        onOpenCard: () => {
          if (modeRef.current === 'gift') setCardOpen(true);
          else if (modeRef.current !== 'add') { setMode('edit'); setTab('card'); }
        },
        onTapWrapped: () => actions.current.unwrap(),
        onUnwrapped: () => actions.current.unwrapped(),
        onTapGift: (id) => actions.current.tapGift(id),
        onGiftOut: (id) => actions.current.giftOut(id),
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      scene.current = s;
      s.setTree(treeRef.current);
      s.setEditing(modeRef.current === 'edit');
      actions.current.sync();
      setStatus('ready');
      if (openWhenReady.current) { openWhenReady.current = false; s.unwrap(); }
      if (process.env.NODE_ENV === 'development') (window as unknown as { __tree: TreeScene }).__tree = s;
    }).catch((err) => {
      console.error('Christmas tree scene could not start:', err);
      if (!gone) setStatus('failed');
    });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, [update]);

  // Tips and undo step aside after a while so they never sit on top of the pot
  useEffect(() => {
    if (mode !== 'edit') return;
    const timer = setTimeout(() => { setNote(null); setHint(false); }, 8000);
    return () => clearTimeout(timer);
  }, [mode, note]);

  useEffect(() => { scene.current?.setTree(tree); }, [tree]);
  useEffect(() => { scene.current?.setEditing(mode === 'edit'); }, [mode]);
  useEffect(() => { scene.current?.select(selected); }, [selected]);
  useEffect(() => {
    if (mode !== 'edit') return;
    if (tab === 'card') scene.current?.faceCard();
    else scene.current?.faceFront();
    panel.current?.scrollTo({ top: 0 });
    const bar = tabBar.current;
    const active = bar?.querySelector<HTMLElement>('[aria-current]');
    if (bar && active) bar.scrollTo({ left: active.offsetLeft - bar.clientWidth / 2 + active.clientWidth / 2 });
  }, [tab, mode]);

  // ─── Gifts ───────────────────────────────────────────────────────────────

  const fetchGifts = useCallback(async (at: Access) => {
    setGiftState('loading');
    try {
      const list = await loadGifts(at.tree, at.key);
      setGifts(list);
      setGiftState('ready');
    } catch {
      setGiftState('failed');
    }
  }, []);
  useEffect(() => {
    setGifts([]);
    setGiftState('idle');
    if (access) void fetchGifts(access);
  }, [access, fetchGifts]);

  const showGifts = mode === 'gift' || mode === 'add';
  const pale = !BACKDROPS.find((b) => b.id === tree.backdrop)!.dark;
  actions.current = {
    unwrap: () => {
      if (!wrapped) return;
      if (scene.current) scene.current.unwrap();
      else if (status === 'loading') openWhenReady.current = true;
      else actions.current.unwrapped();
    },
    unwrapped: () => { setWrapped(false); markSeen(seenKey.current); },
    tapGift: (id) => {
      if (mode === 'add') { setNote({ text: `Only ${tree.to || 'the person this tree is for'} can open these.` }); return; }
      if (busy.current) return;
      busy.current = true;
      setNoteId(null);
      section.current?.scrollIntoView({ block: 'start' });
      if (scene.current) scene.current.openGift(id);
      else actions.current.giftOut(id);
    },
    giftOut: (id) => {
      busy.current = false;
      setNoteId(id);
      markSeen(id);
      setSeen((v) => new Set(v).add(id));
    },
    sync: () => {
      scene.current?.setWrapped(mode === 'gift' && wrapped, pale);
      scene.current?.setGifts(showGifts ? gifts : [], seen);
    },
  };
  useEffect(() => { actions.current.sync(); }, [mode, wrapped, pale, gifts, seen]);

  const unopened = gifts.filter((g) => !seen.has(g.id));
  const noteGift = gifts.find((g) => g.id === noteId);
  const nextGift = noteGift
    ? unopened[0] ?? (gifts.length > 1 ? gifts[(gifts.indexOf(noteGift) + 1) % gifts.length] : undefined)
    : unopened[0] ?? gifts[0];
  const closeNote = () => { setNoteId(null); scene.current?.closeGift(); };

  /** The maker's own tree: the gifts friends left, without the wrapping. */
  const lookUnderTree = async () => {
    const key = keyFor(treeRef.current.to);
    try {
      const id = await treeIdOf(key);
      setSeen(new Set(readSeen()));
      setShareUrl('');
      setMine(true);
      setWrapped(false);
      setNote(null);
      setAccess({ tree: id, key });
      setMode('gift');
      requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'start' }));
    } catch {
      setNote({ text: 'This browser cannot open gifts. Try another one.' });
    }
  };

  // Worked out ahead of the tap: phones only allow sharing straight after one
  useEffect(() => {
    if (tab !== 'done' || mode !== 'edit') return;
    let gone = false;
    treeIdOf(keyFor(tree.to)).then((id) => { if (!gone) setInviteId(id); }).catch(() => { /* no invite button */ });
    return () => { gone = true; };
  }, [tab, mode, tree.to]);

  const goTo = (id: TabId) => {
    setTab(id);
    setSelected(null);
    setNote(null);
    heading.current?.focus({ preventScroll: true });
  };

  const addItem = (id: string) => {
    const kind = ITEM_BY_ID.get(id)!.kind;
    const t = treeRef.current;
    const mine = t.items.filter((p) => ITEM_BY_ID.get(p.id)?.kind === kind);
    const uid = newUid();
    if (mine.length >= RECIPE[kind].max) {
      // Tray is full: the new piece takes the place of the selected one, or the one added first
      const out = mine.find((p) => p.uid === selected) ?? mine[0];
      update({ ...t, items: [...t.items.filter((p) => p.uid !== out.uid), { uid, id, u: out.u, a: out.a }] });
      setNote({ text: `${ITEM_BY_ID.get(id)!.name} replaced ${ITEM_BY_ID.get(out.id)!.name}.`, undo: t });
    } else {
      const [u, a] = freeSpot(t.items, kind);
      update({ ...t, items: [...t.items, { uid, id, u, a }] });
      setNote(null);
    }
    setSelected(null);
    scene.current?.faceTo(uid);
  };

  const removeItem = (uid: string) => {
    const t = treeRef.current;
    const gone = t.items.find((p) => p.uid === uid);
    if (!gone) return;
    update({ ...t, items: t.items.filter((p) => p.uid !== uid) });
    setSelected(null);
    setNote({ text: `${ITEM_BY_ID.get(gone.id)!.name} is off the tree.`, undo: t });
  };

  const nudge = (uid: string, key: string) => {
    const d = { ArrowUp: [0.03, 0], ArrowDown: [-0.03, 0], ArrowLeft: [0, -0.12], ArrowRight: [0, 0.12] }[key];
    if (!d) return false;
    const t = treeRef.current;
    update({
      ...t,
      items: t.items.map((p) => p.uid === uid
        ? { ...p, u: Math.min(0.95, Math.max(0.02, p.u + d[0])), a: p.a + d[1] }
        : p),
    });
    setSelected(uid);
    scene.current?.faceTo(uid);
    return true;
  };

  const share = async (path: string, title: string, text: string) => {
    const url = `${window.location.origin}/christmas#${path}`;
    setShareUrl(url);
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote({ text: 'Link copied. Paste it to someone.' });
    } catch {
      setNote({ text: 'Copy the link from the box to send it.' });
    }
  };
  const sendTree = () => {
    const t = treeRef.current;
    return share(`k=${keyFor(t.to)}&t=${encodeTree(t)}`, 'A gift from Slow Drip', t.to ? `${t.to}, I made you something. Open it.` : 'I made you something. Open it.');
  };
  // Friends get the tree without the wish: that is for one person
  const inviteFriends = (id: string) => {
    const t = treeRef.current;
    return share(`g=${id}&t=${encodeTree({ ...t, wish: '' })}`, 'Put a gift under this tree', `Write a note for ${t.to || 'this tree'} and put it under the tree as a gift.`);
  };

  const savePhoto = async () => {
    const s = scene.current;
    if (!s || saving) return;
    setSaving(true);
    try {
      const blob = await makePhoto(s, treeRef.current, heading.current);
      const file = new File([blob], 'slow-drip-tree.jpg', { type: 'image/jpeg' });
      if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        setNote({ text: 'Photo saved.' });
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setNote({ text: 'The photo could not be saved. Take a screenshot instead.' });
    } finally {
      setSaving(false);
    }
  };

  const leaveGift = () => {
    history.replaceState(null, '', window.location.pathname);
    let draft: TreeState | null = null;
    try { draft = decodeTree(localStorage.getItem(DRAFT_KEY) ?? ''); } catch { /* storage blocked */ }
    update(draft ? dropSoldOut(draft) : applyLook(BARE_TREE, LOOKS[0]));
    setAccess(null);
    setWrapped(false);
    setNoteId(null);
    scene.current?.closeGift();
    startEditing(mine ? 'done' : 'look');
    setMine(false);
  };

  const backdrop = BACKDROPS.find((b) => b.id === tree.backdrop)!;
  const ink = backdrop.dark ? 'text-white' : 'text-[#3d0a1e]';
  const heroButton = `rounded-full px-8 py-4 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current ${
    backdrop.dark ? 'bg-white text-[#54102a] hover:bg-[#f6dbe2]' : 'bg-[#8a1230] text-white hover:bg-[#6d0d25]'}`;
  const tabIndex = TABS.findIndex((t) => t.id === tab);
  const picked = selected ? tree.items.find((p) => p.uid === selected) : undefined;
  const editing = mode === 'edit';
  const outline = 'rounded-full border border-current/40 px-7 py-4 text-base font-semibold transition-colors hover:border-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current';
  const textLink = 'rounded text-sm font-semibold underline underline-offset-4 opacity-90 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current';
  const full = gifts.length >= GIFT_LIMITS.perTree;
  const count = (n: number) => `${n} ${n === 1 ? 'gift' : 'gifts'}`;

  const words = {
    intro: {
      title: 'Make a tree for someone',
      text: 'Decorate a little Christmas tree with the pieces on our table, write a wish, and send it wrapped as a gift. Then come to Slow Drip in Chroy Chongva and make it for real.',
    },
    edit: { title: '', text: '' },
    gift: wrapped
      ? { title: `A gift for ${tree.to || 'you'}`, text: `${tree.from || 'Someone'} wrapped this for you. Something inside is moving.` }
      : mine
        ? {
          title: `Gifts for ${tree.to || 'this tree'}`,
          text: giftState === 'ready' && !gifts.length
            ? 'Nothing here yet. Send friends the invite link, and their gifts will appear under the tree.'
            : 'Friends left these under the tree you made. Tap a box to open it.',
        }
        : {
          title: `A tree for ${tree.to || 'you'}`,
          text: `${tree.from || 'Someone'} decorated this for you and tied a postcard to it.${
            gifts.length ? ` ${gifts.length === 1 ? 'There is a gift' : `There are ${count(gifts.length)}`} from friends under it. Tap a box to open it.` : ''}`,
        },
    add: added
      ? { title: 'Your gift is under the tree', text: `${tree.to || 'The person this tree is for'} can open it the next time they visit their tree.` }
      : {
        title: tree.to ? `Put a gift under the tree for ${tree.to}` : 'Put a gift under this tree',
        text: full
          ? `This tree already has ${count(gifts.length)} under it, and there is no room for more.`
          : `${tree.from || 'Someone'} decorated this tree. Write a note and pick a box. It waits under the tree until ${tree.to || 'the right person'} opens it.`,
      },
  }[mode];

  // The last step has no Next, so Back goes after the content instead of in a
  // bar that would cover part of it.
  const lastStep = tabIndex === TABS.length - 1;
  const backButton = (
    <button
      type="button"
      onClick={() => (tabIndex === 0 ? (setMode('intro'), setHasDraft(true), setNote(null)) : goTo(TABS[tabIndex - 1].id))}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#54102a]/30 py-3 pl-4 pr-5 text-sm font-semibold text-[#54102a] transition-colors hover:border-[#54102a] ${FOCUS}`}
    >
      {tabIndex === 0 ? <X className="h-4 w-4" aria-hidden /> : <ChevronLeft className="h-4 w-4" aria-hidden />}
      {tabIndex === 0 ? 'Close' : 'Back'}
    </button>
  );

  return (
    <section
      ref={section}
      aria-label="Decorate a Christmas tree"
      className={`relative flex w-full flex-col overflow-hidden scroll-mt-(--header-h) lg:h-[calc(100svh-var(--header-h))] lg:flex-row ${
        editing ? 'lg:min-h-[480px]' : 'min-h-[calc(100svh-var(--header-h))] lg:min-h-[620px]'}`}
      style={{ background: `radial-gradient(90% 80% at 62% 38%, ${backdrop.from}, ${backdrop.to})` }}
    >
      {/* ── Words ── */}
      {!editing && (
        <div className={`relative z-10 flex flex-col items-center px-6 text-center lg:w-[44%] lg:shrink-0 lg:items-start lg:justify-center lg:py-10 lg:pl-16 lg:pr-0 lg:text-left xl:pl-24 ${showGifts ? 'pb-9 pt-4' : 'pt-10'} ${noteId ? 'lg:opacity-0' : ''} ${ink}`}>
          <h1 className={`${bricolage.className} text-balance break-words font-bold leading-[0.98] tracking-tight ${
            showGifts ? 'max-w-[15ch] text-4xl sm:text-5xl xl:text-6xl' : 'max-w-[11ch] text-5xl sm:text-6xl xl:text-7xl'}`}>
            {words.title}
          </h1>
          <p className={`max-w-[40ch] text-base leading-relaxed opacity-85 lg:text-lg ${showGifts ? 'mt-3 lg:mt-5' : 'mt-5'}`}>{words.text}</p>
          <div className={`flex flex-wrap items-center justify-center gap-3 lg:justify-start ${showGifts ? 'mt-5 lg:mt-7' : 'mt-7'}`}>
            {mode === 'intro' && (
              <button type="button" className={heroButton} onClick={() => startEditing(hasDraft ? 'big' : 'look')}>
                {hasDraft ? 'Keep decorating' : 'Decorate a tree'}
              </button>
            )}
            {mode === 'gift' && wrapped && (
              <button type="button" className={heroButton} onClick={() => actions.current.unwrap()}>Open your gift</button>
            )}
            {mode === 'gift' && !wrapped && (
              <>
                {nextGift && (
                  <button type="button" className={heroButton} onClick={() => actions.current.tapGift(nextGift.id)}>
                    {unopened.length ? `Open a gift (${unopened.length} left)` : 'See the gifts again'}
                  </button>
                )}
                {!mine && (
                  <button type="button" className={nextGift ? outline : heroButton} onClick={() => { scene.current?.faceCard(); setCardOpen(true); }}>
                    Read the postcard
                  </button>
                )}
                {mine && <button type="button" className={nextGift ? outline : heroButton} onClick={leaveGift}>Back to my tree</button>}
              </>
            )}
            {mode === 'add' && !added && !full && (
              <button type="button" className={heroButton} onClick={() => setAdding(true)}>Wrap a gift</button>
            )}
            {mode === 'add' && (added || full) && (
              <button type="button" className={heroButton} onClick={leaveGift}>Make a tree for someone</button>
            )}
            {mode === 'add' && added && !full && (
              <button type="button" className={outline} onClick={() => { setAdded(false); setAdding(true); }}>Wrap another gift</button>
            )}
          </div>
          {mode === 'gift' && !wrapped && !mine && (
            <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-3 lg:justify-start">
              {access && <button type="button" className={textLink} onClick={() => inviteFriends(access.tree)}>Invite friends to add a gift</button>}
              <button type="button" className={textLink} onClick={leaveGift}>Make a tree back</button>
            </div>
          )}
          {showGifts && !wrapped && giftState === 'failed' && (
            <p role="alert" className="mt-5 max-w-[40ch] text-sm font-medium">
              Gifts from friends did not load.{' '}
              <button type="button" className={textLink} onClick={() => access && fetchGifts(access)}>Try again</button>
            </p>
          )}
          {mode === 'gift' && !wrapped && giftState === 'loading' && (
            <p role="status" className="mt-5 text-sm font-medium opacity-85">Looking under the tree for gifts from friends. This can take a minute.</p>
          )}
          {note && <p role="status" className="mt-5 max-w-[40ch] text-sm font-medium">{note.text}</p>}
          {showGifts && shareUrl.includes('#g=') && (
            <input readOnly aria-label="Link for friends" value={shareUrl} onFocus={(e) => e.currentTarget.select()} className="mt-3 w-full max-w-sm rounded-lg bg-white px-3 py-2.5 text-base text-[#2b2024]" />
          )}
        </div>
      )}

      {/* ── Tree ── */}
      <div className={`relative min-w-0 lg:order-none lg:h-auto lg:flex-1 ${
        editing ? 'order-first h-[42svh] min-h-[180px] lg:min-h-[270px]' : showGifts ? 'order-first h-[50svh] min-h-[340px]' : 'min-h-[400px] flex-1'}`}>
        <div ref={host} className={`absolute inset-0 transition-opacity duration-700 ${showGifts ? '[mask-image:linear-gradient(to_top,transparent,black_4%)] lg:[mask-image:linear-gradient(to_right,transparent,black_18%)]' : ''} ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`} />
        <p className="sr-only">
          {wrapped ? 'A big wrapped gift box.' : `A small potted cypress with ${tree.items.length ? tree.items.map((p) => ITEM_BY_ID.get(p.id)!.name).join(', ') : 'nothing on it yet'}.${showGifts && gifts.length ? ` ${count(gifts.length)} under it.` : ''}`}
        </p>
        {status !== 'ready' && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            {wrapped
              ? <Image src={thumb(pale ? 'box-burgundy' : 'box-drops')} alt="" width={256} height={256} priority className="h-56 w-56 object-contain" />
              : <Image src={LOOKS[0].image} alt="" width={760} height={1120} priority className={`h-full w-auto object-contain ${status === 'loading' ? 'opacity-60' : ''}`} />}
          </div>
        )}

        {editing && (picked || note || hint || status === 'failed') && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4 lg:bottom-6">
            <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-white/95 py-1.5 pl-4 pr-1.5 text-xs font-medium text-[#3d0a1e] sm:text-sm">
              <span role="status" className="py-1.5 pr-2.5">
                {picked
                  ? ITEM_BY_ID.get(picked.id)!.name
                  : note?.text ?? (status === 'failed' ? 'This browser cannot show the 3D tree, but your picks still count.' : HINT)}
              </span>
              {picked ? (
                <button type="button" onClick={() => removeItem(picked.uid)} className={`shrink-0 rounded-full bg-[#8a1230] px-4 py-2 font-semibold text-white ${FOCUS}`}>
                  Take off
                </button>
              ) : note?.undo && (
                <button
                  type="button"
                  onClick={() => { update(note.undo!); setNote(null); }}
                  className={`shrink-0 rounded-full bg-[#f6dbe2] px-4 py-2 font-semibold text-[#54102a] ${FOCUS}`}
                >
                  Undo
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Picking panel ── */}
      {editing && (
        <div className="flex h-[calc(58svh-var(--header-h))] min-h-[240px] flex-col bg-white text-[#2b2024] lg:order-first lg:h-auto lg:w-[430px] lg:shrink-0">
          <div ref={tabBar} className="no-scrollbar relative flex shrink-0 gap-1 overflow-x-auto border-b border-[#54102a]/12 px-3 pt-2 lg:grid lg:grid-cols-4 lg:px-5 lg:pt-3">
            {TABS.map((t) => {
              const n = isKind(t.id) ? countKind(tree.items, t.id) : null;
              const active = t.id === tab;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => goTo(t.id)}
                  className={`shrink-0 whitespace-nowrap border-b-[3px] px-2.5 pb-2 pt-2 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8a1230] ${
                    active ? 'border-[#8a1230] text-[#8a1230]' : 'border-transparent text-[#6b565d] hover:text-[#54102a]'}`}
                >
                  {t.label}
                  {n !== null && <span className="ml-1.5 font-normal tabular-nums">{n}/{RECIPE[t.id as ItemKind].max}</span>}
                </button>
              );
            })}
          </div>

          <div ref={panel} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 lg:px-7 lg:py-6">
            {isKind(tab) && (
              <KindPanel
                kind={tab}
                tree={tree}
                headingRef={heading}
                onAdd={addItem}
                onRemove={removeItem}
                onNudge={nudge}
              />
            )}

            {tab === 'look' && (
              <>
                <PanelHeading ref={heading} title="Pick a look" sub="Copy one of ours and change it, or start from a bare tree." />
                <div className="mt-4 grid grid-cols-4 gap-2 lg:grid-cols-2 lg:gap-3">
                  {LOOKS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => chooseLook(l)}
                      className={`group flex flex-col items-center rounded-2xl bg-[#f7eef0] px-1.5 pb-3 pt-2 transition-colors hover:bg-[#f6dbe2] ${FOCUS}`}
                    >
                      <Image src={l.image} alt="" width={760} height={1120} sizes="160px" className="h-24 w-auto lg:h-40" />
                      <span className="mt-1 text-center text-xs font-semibold leading-tight text-[#54102a] lg:text-sm">{l.name}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => { chooseLook(null); setTab('big'); }} className={`${SECONDARY} mt-4 w-full`}>
                  Start from a bare tree
                </button>
              </>
            )}

            {tab === 'pot' && (
              <>
                <PanelHeading ref={heading} title="Dress the pot" sub="The wrap and bow make it look like a gift." />
                <div className="mt-5 space-y-6">
                  <Choice legend="Wrap" options={WRAPS} value={tree.wrap} onChange={(wrap) => update({ ...tree, wrap })} image={(id) => thumb(`wrap-${id}`)} />
                  <Choice legend="Ribbon" options={RIBBONS} value={tree.ribbon} onChange={(ribbon) => update({ ...tree, ribbon })} image={(id) => thumb(`ribbon-${id}`)} />
                  <fieldset>
                    <legend className="text-sm font-semibold text-[#54102a]">Extras</legend>
                    <Toggle label="Warm battery lights (only a few sets)" checked={tree.lights} onChange={(lights) => update({ ...tree, lights })} />
                    <Toggle label="Silver bead garland" checked={tree.garland} onChange={(garland) => update({ ...tree, garland })} />
                  </fieldset>
                  <fieldset>
                    <legend className="mb-2 text-sm font-semibold text-[#54102a]">Backdrop</legend>
                    <div className="flex gap-3">
                      {BACKDROPS.map((b) => (
                        <label key={b.id} className="cursor-pointer" title={b.name}>
                          <input type="radio" name="backdrop" className="peer sr-only" checked={tree.backdrop === b.id} onChange={() => update({ ...tree, backdrop: b.id })} />
                          <span
                            className="block h-11 w-11 rounded-full border border-[#54102a]/20 ring-offset-2 peer-checked:ring-2 peer-checked:ring-[#8a1230] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#8a1230]"
                            style={{ background: b.from }}
                          />
                          <span className="sr-only">{b.name}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </>
            )}

            {tab === 'card' && (
              <>
                <PanelHeading ref={heading} title="Write a postcard" sub="A wish for someone. It hangs on the tree." />
                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="To" value={tree.to} max={LIMITS.name} onChange={(to) => update({ ...tree, to })} />
                    <Field label="From" value={tree.from} max={LIMITS.name} onChange={(from) => update({ ...tree, from })} />
                  </div>
                  <Field label="Your wish" value={tree.wish} max={LIMITS.wish} long onChange={(wish) => update({ ...tree, wish })} />
                  <Toggle label="Add gem stickers" checked={tree.gems} onChange={(gems) => update({ ...tree, gems })} />
                </div>
              </>
            )}

            {tab === 'done' && (
              <>
                <PanelHeading ref={heading} title="Give it away" sub={`Your tree arrives wrapped as a gift, and ${tree.to || 'they'} can tap to open it. ${
                  tree.wish ? 'Your wish travels inside the link. We never see it.' : 'You have not written a wish yet, so the postcard will be blank.'}`} />
                <div className="mt-5 flex flex-col gap-2.5">
                  <button type="button" onClick={sendTree} className={PRIMARY}>Send the tree</button>
                  <button type="button" onClick={savePhoto} disabled={saving || status !== 'ready'} className={`${SECONDARY} disabled:opacity-50`}>
                    {saving ? 'Saving the photo' : 'Save a photo'}
                  </button>
                  {shareUrl.includes('#k=') && <ShareBox label="Your link" url={shareUrl} />}
                </div>
                {inviteId && (
                  <div className="mt-6 rounded-2xl bg-[#1d3d2d] p-5 text-white">
                    <h3 className={`${bricolage.className} text-xl font-bold`}>Fill it with gifts</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#d5e6da]">
                      Invite friends to write a note for {tree.to || 'this tree'}. Each note becomes a gift box under the tree.
                      Friends can only add gifts. You and whoever you send the tree to can open them.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button type="button" onClick={() => inviteFriends(inviteId)} className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#1d3d2d] transition-colors hover:bg-[#d5e6da] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                        Invite friends
                      </button>
                      <button type="button" onClick={lookUnderTree} className="rounded-full border border-white/45 px-5 py-3 text-sm font-semibold transition-colors hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                        Look under the tree
                      </button>
                    </div>
                    {shareUrl.includes('#g=') && <ShareBox label="Link for friends" url={shareUrl} light />}
                    <p className="mt-3 text-sm leading-relaxed text-[#d5e6da]">Gifts belong to the name on the postcard. A new name starts an empty tree.</p>
                  </div>
                )}
                <TrayList tree={tree} />
                <div className="mt-6">{backButton}</div>
              </>
            )}
          </div>

          {!lastStep && <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#54102a]/12 px-5 py-3 lg:px-7">
            {backButton}
            <button type="button" onClick={() => goTo(TABS[tabIndex + 1].id)} className={`${PRIMARY} py-3`}>
              Next: {TABS[tabIndex + 1].next}
            </button>
          </div>}
        </div>
      )}

      <Dialog open={welcome} onOpenChange={setWelcome}>
        <DialogContent className="max-h-[92svh] gap-0 overflow-y-auto rounded-3xl border-0 bg-white p-6 text-[#2b2024] sm:max-w-lg sm:p-9">
          <DialogTitle className={`${bricolage.className} pr-8 text-balance text-3xl font-bold leading-[1.05] tracking-tight text-[#54102a] sm:text-4xl`}>
            Decorate here, then make it for real
          </DialogTitle>
          <DialogDescription className="mt-3 text-base leading-relaxed text-[#5d4a4f]">
            You can decorate this tree with your own hands at Slow Drip in Chroy Chongva.
          </DialogDescription>
          <ol className="mt-5">
            {WELCOME_STEPS.map(({ image, title, text }) => (
              <li key={title} className="grid grid-cols-[88px_1fr] items-center gap-4 border-t border-[#54102a]/12 py-3 sm:grid-cols-[112px_1fr]">
                <Image src={`/asset/christmas/${image}.webp`} alt="" width={1040} height={720} sizes="112px" className="w-full" />
                <div>
                  <h3 className="text-base font-semibold text-[#54102a]">{title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#5d4a4f]">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row-reverse">
            <button type="button" onClick={() => setWelcome(false)} className={`${PRIMARY} sm:flex-1`}>Start decorating</button>
            <a href="#book" onClick={() => setWelcome(false)} className={`${SECONDARY} text-center sm:flex-1`}>Book a table</a>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cardOpen} onOpenChange={setCardOpen}>
        <DialogContent className="gap-0 rounded-md border-0 bg-[#fffdf8] p-3 text-[#2b2024] sm:max-w-xl [&>button]:right-7 [&>button]:top-7">
          <div tabIndex={0} className="max-h-[calc(90svh-1.5rem)] overflow-y-auto border-2 border-[#8a1230] px-6 py-8 outline-none focus-visible:ring-2 focus-visible:ring-[#8a1230]/40 sm:px-10 sm:py-10">
            <DialogTitle className={`${bricolage.className} break-words text-3xl font-bold tracking-normal text-[#8a1230]`}>
              {tree.to ? `To ${tree.to}` : 'To you'}
            </DialogTitle>
            <DialogDescription className="mt-5 whitespace-pre-wrap break-words text-lg leading-relaxed text-[#2b2024]">
              {tree.wish || 'This postcard was left blank. The tree says it all.'}
            </DialogDescription>
            {tree.from && <p className="mt-7 break-words text-right text-lg font-semibold text-[#54102a]">From {tree.from}</p>}
          </div>
        </DialogContent>
      </Dialog>

      {noteGift && access?.key && (
        <GiftNote
          gift={noteGift}
          tree={access.tree}
          treeKey={access.key}
          next={nextGift && nextGift.id !== noteGift.id ? { left: unopened.length, open: () => actions.current.tapGift(nextGift.id) } : null}
          onClose={closeNote}
          onRemoved={() => { closeNote(); setGifts((l) => l.filter((g) => g.id !== noteGift.id)); }}
        />
      )}
      {mode === 'add' && access && (
        <AddGift
          open={adding}
          onOpenChange={setAdding}
          tree={access.tree}
          to={tree.to}
          onAdded={(g) => {
            setAdding(false);
            setAdded(true);
            setNote(null);
            setGifts((l) => [...l.filter((x) => x.id !== g.id), g]);
            section.current?.scrollIntoView({ block: 'start' });
          }}
        />
      )}
    </section>
  );
}

// ─── Panel pieces ──────────────────────────────────────────────────────────

function PanelHeading({ title, sub, ref }: { title: string; sub: string; ref: React.Ref<HTMLHeadingElement> }) {
  return (
    <>
      <h2 ref={ref} tabIndex={-1} className={`${bricolage.className} text-2xl font-bold leading-tight text-[#54102a] outline-none lg:text-3xl`}>{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-[#5d4a4f]">{sub}</p>
    </>
  );
}

function KindPanel({ kind, tree, headingRef, onAdd, onRemove, onNudge }: {
  kind: ItemKind;
  tree: TreeState;
  headingRef: React.Ref<HTMLHeadingElement>;
  onAdd: (id: string) => void;
  onRemove: (uid: string) => void;
  onNudge: (uid: string, key: string) => boolean;
}) {
  const { max, one } = RECIPE[kind];
  const mine = tree.items.filter((p) => ITEM_BY_ID.get(p.id)?.kind === kind);
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <PanelHeading ref={headingRef} title={`Pick ${max} ${max > 1 ? `${one}s` : one}`} sub={HINTS[kind]} />
        </div>
        {/* The tray: one dish per piece in the recipe */}
        <ul className="flex shrink-0 gap-1.5" aria-label="On your tree">
          {Array.from({ length: max }, (_, i) => {
            const p = mine[i];
            const name = p && ITEM_BY_ID.get(p.id)!.name;
            return (
              <li key={p?.uid ?? `empty${i}`}>
                {p ? (
                  <button
                    type="button"
                    onClick={() => onRemove(p.uid)}
                    onKeyDown={(e) => { if (onNudge(p.uid, e.key)) e.preventDefault(); }}
                    aria-label={`Take ${name} off the tree. Arrow keys move it.`}
                    className={`group relative block h-11 w-11 rounded-full bg-[#f6dbe2] p-1 ${FOCUS}`}
                  >
                    <Image src={thumb(p.id)} alt="" width={256} height={256} sizes="44px" className="h-full w-full object-contain" />
                    <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#54102a] text-[11px] leading-none text-white">×</span>
                  </button>
                ) : (
                  <span className="block h-11 w-11 rounded-full border-2 border-dashed border-[#54102a]/25" />
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-x-2 gap-y-3 lg:grid-cols-3 lg:gap-3">
        {ITEMS.filter((i) => i.kind === kind && !i.out).map((item) => {
          const n = mine.filter((p) => p.id === item.id).length;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onAdd(item.id)}
              aria-label={`Add ${item.name}${item.few ? ', only a few at the shop' : ''}${n ? `, ${n} on the tree` : ''}`}
              className={`relative flex flex-col items-center rounded-2xl bg-[#f7eef0] px-1 pb-2.5 pt-2 transition-colors hover:bg-[#f6dbe2] active:bg-[#f0c9d4] ${FOCUS}`}
            >
              <Image src={thumb(item.id)} alt="" width={256} height={256} sizes="120px" className="aspect-square w-[82%] object-contain" />
              <span className="mt-1 text-center text-xs font-medium leading-tight text-[#2b2024] lg:text-[13px]">{item.name}</span>
              {item.few && <span className="mt-0.5 text-center text-[11px] leading-tight text-[#8a1230] lg:text-xs">Only a few</span>}
              {n > 0 && (
                <span aria-hidden className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8a1230] px-1 text-xs font-semibold tabular-nums text-white">{n}</span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Choice<T extends string>({ legend, options, value, onChange, image }: {
  legend: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (v: T) => void;
  image: (id: T) => string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-[#54102a]">{legend}</legend>
      <div className="grid grid-cols-3 gap-2.5">
        {options.map((o) => (
          <label key={o.id} className="cursor-pointer">
            <input type="radio" name={legend} className="peer sr-only" checked={value === o.id} onChange={() => onChange(o.id)} />
            <span className="flex flex-col items-center rounded-2xl bg-[#f7eef0] px-1 pb-2.5 pt-2 ring-[#8a1230] transition-colors hover:bg-[#f6dbe2] peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#8a1230]">
              <Image src={image(o.id)} alt="" width={256} height={256} sizes="110px" className="aspect-square w-[78%] object-contain" />
              <span className="mt-1 text-center text-xs font-medium leading-tight">{o.name}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5 text-sm font-medium">
      {label}
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-[#b7a3a9] transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#8a1230] peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#8a1230]" />
    </label>
  );
}

function Field({ label, value, max, long, onChange }: {
  label: string; value: string; max: number; long?: boolean; onChange: (v: string) => void;
}) {
  // 16px text: anything smaller makes iPhones zoom in on focus
  const cls = `mt-1.5 w-full rounded-lg border border-[#54102a]/25 bg-white px-3 py-2.5 text-base font-normal text-[#2b2024] ${FOCUS}`;
  return (
    <label className="block text-sm font-semibold text-[#54102a]">
      <span className="flex justify-between">
        {label}
        {long && <span className="font-normal tabular-nums text-[#6b565d]">{value.length}/{max}</span>}
      </span>
      {long
        ? <textarea rows={7} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className={`${cls} resize-none`} />
        : <input type="text" maxLength={max} value={value} autoComplete="off" onChange={(e) => onChange(e.target.value)} className={cls} />}
    </label>
  );
}

function ShareBox({ label, url, light }: { label: string; url: string; light?: boolean }) {
  return (
    <label className={`mt-3 block text-sm font-semibold ${light ? 'text-white' : 'text-[#54102a]'}`}>
      {label}
      <input
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        className={`mt-1.5 w-full rounded-lg border border-[#54102a]/25 bg-white px-3 py-2.5 text-base font-normal text-[#2b2024] ${FOCUS}`}
      />
    </label>
  );
}

function TrayList({ tree }: { tree: TreeState }) {
  return (
    <div className="mt-8">
      <h3 className={`${bricolage.className} text-xl font-bold text-[#54102a]`}>Make it for real</h3>
      <p className="mt-1 text-sm leading-relaxed text-[#5d4a4f]">
        Decorate this tree with your own hands at Slow Drip in Chroy Chongva. Book a table and our team will contact you, or just walk in.
        There is no deadline: we keep your tree until you come back to finish it.
      </p>
      <a href="#book" className={`${PRIMARY} mt-4 block text-center`}>Book a table</a>
      <h4 className="mt-6 text-sm font-semibold text-[#54102a]">Your piece list</h4>
      <p className="mt-1 text-sm leading-relaxed text-[#5d4a4f]">
        Show this at the shop. If a piece has run out, we will help you find the closest match.
      </p>
      <dl className="mt-3 text-sm">
        {trayRows(trayOf(tree)).map((r) => <TrayRow key={r.label} {...r} />)}
      </dl>
    </div>
  );
}

function TrayRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 border-t border-[#54102a]/12 py-2.5">
      <dt className="w-24 shrink-0 font-semibold text-[#54102a]">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

// ─── Photo card ────────────────────────────────────────────────────────────

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const img = new window.Image();
  img.onload = () => ok(img);
  img.onerror = no;
  img.src = src;
});

/** 4:5 portrait, the tallest Instagram shows in the feed. */
async function makePhoto(scene: TreeScene, tree: TreeState, sample: HTMLElement | null): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const b = BACKDROPS.find((x) => x.id === tree.backdrop)!;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, H * 0.75);
  grad.addColorStop(0, b.from);
  grad.addColorStop(1, b.to);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Margin leaves room for the title above and the logo below
  g.drawImage(scene.snapshot(W, H, 1.22), 0, 0);

  g.fillStyle = b.dark ? '#ffffff' : '#54102a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const face = sample ? getComputedStyle(sample).fontFamily : 'sans-serif';
  g.font = `700 76px ${face}`;
  g.fillText(tree.to ? `A tree for ${tree.to}` : 'Merry Christmas', W / 2, 96, W - 140);
  const logo = await loadImage(b.dark ? '/asset/Logo/white_logo.png' : '/asset/Logo/black_logo.png').catch(() => null);
  if (logo) {
    const h = 130;
    const w = (logo.width / logo.height) * h;
    g.drawImage(logo, W / 2 - w / 2, H - h - 14, w, h);
  }
  return new Promise((ok, no) => c.toBlob((blob) => (blob ? ok(blob) : no(new Error('No photo'))), 'image/jpeg', 0.92));
}
