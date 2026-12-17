import { listenTo } from '../listeners';
import { v1ReadyEvent } from '../listeners/event-creators';

// Callbacks for the legacy (V1) editor hooks, `elementor.hooks`: WordPress-style filters and actions.
type LegacyCallback = ( ...args: never[] ) => unknown;

type LegacyHooks = {
	addFilter: ( name: string, callback: LegacyCallback ) => void;
	addAction: ( name: string, callback: LegacyCallback ) => void;
	applyFilters: < T >( name: string, value: T, ...args: unknown[] ) => T;
};

type WindowWithLegacyHooks = Window & { elementor?: { hooks?: Partial< LegacyHooks > } };

const getHooks = () => ( window as WindowWithLegacyHooks ).elementor?.hooks;

function addWhenReady( type: 'addFilter' | 'addAction', name: string, callback: LegacyCallback ) {
	const tryAdd = () => {
		const add = getHooks()?.[ type ];

		if ( ! add ) {
			return false;
		}

		add( name, callback );

		return true;
	};

	// Legacy views (e.g. the Structure panel rows) may render before v1 is ready, so add as early as the hooks exist.
	if ( tryAdd() ) {
		return;
	}

	listenTo( v1ReadyEvent(), () => {
		tryAdd();
	} );
}

export function addLegacyFilter< T, TArgs extends unknown[] = unknown[] >(
	name: string,
	callback: ( value: T, ...args: TArgs ) => T
) {
	addWhenReady( 'addFilter', name, callback as unknown as LegacyCallback );
}

export function addLegacyAction< TArgs extends unknown[] = unknown[] >(
	name: string,
	callback: ( ...args: TArgs ) => void
) {
	addWhenReady( 'addAction', name, callback as unknown as LegacyCallback );
}

// The value after the legacy filters ran on it; the value itself before the hooks exist.
export function applyLegacyFilters< T >( name: string, value: T, ...args: unknown[] ): T {
	const applyFilters = getHooks()?.applyFilters;

	return applyFilters ? applyFilters( name, value, ...args ) : value;
}
