import { renderHook } from '@testing-library/react';

import { getElementsPanelNoticeContainer } from '../../utils/get-notice-container';
import { useElementsPanelNoticeContainer } from '../use-elements-panel-notice-container';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateUseListenTo: ( _events: unknown[], resolver: () => HTMLElement | null ) => resolver(),
	routeCloseEvent: ( route: string ) => route,
	routeOpenEvent: ( route: string ) => route,
	v1ReadyEvent: () => 'ready',
	windowEvent: ( name: string ) => name,
} ) );

jest.mock( '@elementor/editor-elements-panel', () => ( {
	getElementsPanelSelection: () => 'atomic',
	subscribeToElementsPanelSelection: () => () => {},
} ) );

describe( 'useElementsPanelNoticeContainer', () => {
	beforeEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'returns the visible notice container', () => {
		const notice = document.createElement( 'div' );
		notice.className = 'elementor-panel-elements-notice-area';
		document.body.append( notice );

		const { result } = renderHook( () => useElementsPanelNoticeContainer() );

		expect( result.current ).toBe( notice );
		expect( getElementsPanelNoticeContainer() ).toBe( notice );
	} );
} );
