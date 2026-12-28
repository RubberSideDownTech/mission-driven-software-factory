import { defineFacet, Translations } from '@earendil-works/pi-roam/v1';
import { DescriptionIcon, type MakeProps, thingPage, useMakeState, useMessages } from '@earendil-works/pi-roam/v1/web';
import { useState } from 'react';
import { messages, Notebook } from './contract.ts';

function MakeNotebook({ onState, blocked }: MakeProps<{ root: string }>) {
  const { t } = useMessages(messages);
  const [root, setRoot] = useState('');
  useMakeState(onState, () => root.startsWith('/')
    ? { kind: 'ready', input: { root } }
    : { kind: 'missing', line: t('missing') }, [root, t]);
  return <label>{t('folder')}<input disabled={blocked} value={root} onChange={e => setRoot(e.target.value)} /></label>;
}

export default defineFacet((_host, self) => {
  self.contribute(Translations, messages.translations);
  thingPage(self, Notebook, {
    title: messages.message('title'), icon: DescriptionIcon, views: [], configuration: true,
    hiddenLine: messages.message('hidden'), make: { component: MakeNotebook },
  });
});
