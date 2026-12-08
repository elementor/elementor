import { __privateListenTo as listenTo, addLegacyAction } from '@elementor/editor-v1-adapters';

import { getNavigatorLayout } from '../../legacy/navigator';
import { type NavigatorLayout } from '../../legacy/types';
import { getCurrentNavigatorLayout, trackNavigatorLayout } from '../navigator-layout';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	addLegacyAction: jest.fn(),
	__privateListenTo: jest.fn(),
	v1ReadyEvent: () => ( { type: 'v1-ready' } ),
} ) );
jest.mock( '../../legacy/navigator', () => ( { getNavigatorLayout: jest.fn() } ) );

const createLayout = ( hasRoot = true ) =>
	( { getRootModel: () => ( hasRoot ? { get: jest.fn() } : null ) } ) as unknown as NavigatorLayout;

const getAction = ( name: string ) =>
	jest.mocked( addLegacyAction ).mock.calls.find( ( [ actionName ] ) => actionName === name )?.[ 1 ] as (
		layout: NavigatorLayout
	) => void;

describe( 'trackNavigatorLayout', () => {
	afterEach( () => {
		getAction( 'navigator/layout/destroy' )?.( getCurrentNavigatorLayout() as NavigatorLayout );
		jest.clearAllMocks();
	} );

	it( 'follows the layout that shows and is destroyed', () => {
		// Arrange.
		const layout = createLayout();
		trackNavigatorLayout();

		// Act.
		getAction( 'navigator/layout/show' )( layout );
		const shown = getCurrentNavigatorLayout();
		getAction( 'navigator/layout/destroy' )( createLayout() );
		const afterOtherDestroyed = getCurrentNavigatorLayout();
		getAction( 'navigator/layout/destroy' )( layout );

		// Assert.
		expect( shown ).toBe( layout );
		expect( afterOtherDestroyed ).toBe( layout );
		expect( getCurrentNavigatorLayout() ).toBeNull();
	} );

	it( 'picks up a layout that is already showing', () => {
		// Arrange.
		const layout = createLayout();
		jest.mocked( getNavigatorLayout ).mockReturnValue( layout );

		// Act.
		trackNavigatorLayout();

		// Assert.
		expect( getCurrentNavigatorLayout() ).toBe( layout );
	} );

	it( 'picks up a layout that showed before its actions were added', () => {
		// Arrange.
		const layout = createLayout();
		jest.mocked( getNavigatorLayout ).mockReturnValue( null );
		trackNavigatorLayout();
		const onV1Ready = jest.mocked( listenTo ).mock.calls[ 0 ][ 1 ] as () => void;

		// Act.
		jest.mocked( getNavigatorLayout ).mockReturnValue( layout );
		onV1Ready();

		// Assert.
		expect( getCurrentNavigatorLayout() ).toBe( layout );
	} );

	it( 'ignores a layout that has not rendered its elements yet', () => {
		// Arrange.
		jest.mocked( getNavigatorLayout ).mockReturnValue( createLayout( false ) );

		// Act.
		trackNavigatorLayout();

		// Assert.
		expect( getCurrentNavigatorLayout() ).toBeNull();
	} );
} );
