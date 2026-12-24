import { getWidgetsCache } from '@elementor/editor-elements';

import { getAtomicWidgets, type WidgetsCache } from '../utils/get-atomic-widgets';
import { useRefreshedWidgets } from './use-refreshed-widgets';

const readAtomicWidgets = () => getAtomicWidgets( getWidgetsCache() as WidgetsCache | null );

export function useAtomicWidgets() {
	return useRefreshedWidgets( readAtomicWidgets );
}
