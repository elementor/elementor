import { useEffect, useState } from 'react';

import { type ExtendedWindow } from '../types';
import { type WidgetsCache } from '../utils/get-atomic-widgets';

const REFRESHED_ACTION = 'elementor/widgets/refreshed';

export function useRefreshedWidgets( readWidgets: () => WidgetsCache ) {
	const [ widgets, setWidgets ] = useState( readWidgets );

	useEffect( () => {
		const hooks = ( window as unknown as ExtendedWindow ).elementor?.hooks;

		const onRefresh = () => setWidgets( readWidgets() );

		hooks?.addAction( REFRESHED_ACTION, onRefresh );

		return () => hooks?.removeAction( REFRESHED_ACTION, onRefresh );
	}, [ readWidgets ] );

	return widgets;
}
