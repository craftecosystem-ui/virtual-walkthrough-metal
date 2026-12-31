import { AHEAD } from '../../src/metal/i18n/ahead'

/** Runs while the page is still being read, once its styles are there. */
export const Letters = () => <script dangerouslySetInnerHTML={{ __html: AHEAD }} />
