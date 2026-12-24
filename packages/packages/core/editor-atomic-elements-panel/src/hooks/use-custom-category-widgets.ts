import { getWidgetsCache } from '@elementor/editor-elements';

import { type WidgetsCache } from '../utils/get-atomic-widgets';
import { getCustomCategoryWidgets } from '../utils/get-custom-categories';
import { useRefreshedWidgets } from './use-refreshed-widgets';

const readCustomCategoryWidgets = () => getCustomCategoryWidgets( getWidgetsCache() as WidgetsCache | null );

export function useCustomCategoryWidgets() {
	return useRefreshedWidgets( readCustomCategoryWidgets );
}
