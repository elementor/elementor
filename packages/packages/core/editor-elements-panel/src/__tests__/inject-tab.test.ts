import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';

import { injectTab } from '../inject-tab';
import { __resetInjectedTabs, getInjectedTabs } from '../injected-tabs';
import { getTab } from '../tabs';

jest.mock( '@elementor/editor-v1-adapters' );

const component = () => null;

describe( 'injectTab panel routing', () => {
	beforeEach( () => {
		__resetInjectedTabs();
		jest.mocked( listenTo ).mockClear();
	} );

	it( 'should keep an atomic only tab out of the legacy panel', () => {
		// Act.
		injectTab( { id: 'atomic-only', label: 'Atomic only', component, panel: 'atomic' } );

		// Assert.
		expect( getTab( 'atomic-only' ) ).toBeNull();
		expect( listenTo ).not.toHaveBeenCalled();
		expect( getInjectedTabs().map( ( { id } ) => id ) ).toEqual( [ 'atomic-only' ] );
	} );

	it( 'should keep a legacy only tab out of the atomic panel', () => {
		// Act.
		injectTab( { id: 'legacy-only', label: 'Legacy only', component, panel: 'legacy' } );

		// Assert.
		expect( getTab( 'legacy-only' ) ).not.toBeNull();
		expect( listenTo ).toHaveBeenCalled();
		expect( getInjectedTabs() ).toEqual( [] );
	} );
} );
