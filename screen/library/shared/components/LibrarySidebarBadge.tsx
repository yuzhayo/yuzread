const badges = {
  library: new URL('../../sidebar/assets/library.png', import.meta.url).href,
  history: new URL('../../sidebar/assets/history.png', import.meta.url).href,
  setting: new URL('../../sidebar/assets/setting.png', import.meta.url).href,
};
export type LibraryBadge = keyof typeof badges;
export const isLibraryBadge = (v: unknown): v is LibraryBadge =>
  typeof v === 'string' && Object.hasOwn(badges, v);
export default function LibrarySidebarBadge({ icon }: { icon: LibraryBadge }) {
  return (
    <img
      alt=""
      draggable={false}
      src={badges[icon]}
      style={{
        display: 'block',
        width: '100%',
        height: '80%',
        maxWidth: 32,
        maxHeight: 32,
        objectFit: 'contain',
      }}
    />
  );
}
