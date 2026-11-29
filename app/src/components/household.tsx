// The "Household" picker shared by My Drawer and the Dashboard.
import { Field, Select } from '@/components/ui';
import { HOUSEHOLDS } from '@/lib/data';
import { useLang, type Translate } from '@/lib/i18n';
import { setHousehold, useStore } from '@/lib/store';

export const hhName = (h: string, L: Translate) => (h === 'MINE' ? L('Mi hogar', 'My household') : L('Hogar de ejemplo ', 'Sample household ') + h);

// My Drawer also shows each sample household's comuna; the Dashboard does not.
export function HouseholdSwitch({ withComuna }: { withComuna?: boolean }) {
  const { L } = useLang();
  const S = useStore();
  const opts = ['MINE'].concat(Object.keys(HOUSEHOLDS));
  return (
    <Field label={L('Hogar', 'Household')} style={{ minWidth: 220 }}>
      <Select
        label={L('Hogar', 'Household')}
        value={S.current}
        options={opts.map((h) => [h, hhName(h, L) + (withComuna && h !== 'MINE' ? ' · ' + HOUSEHOLDS[h] : '')] as [string, string])}
        onChange={setHousehold}
      />
    </Field>
  );
}
