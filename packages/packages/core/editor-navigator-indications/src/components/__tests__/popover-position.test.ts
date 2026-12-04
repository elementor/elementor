import { STRUCTURE_FILTER_POPOVER_WIDTH_PX, subscribeStructureFilterPopoverAnchorPosition } from '../popover-position';

const rect = ( left: number, top: number, width: number, height: number ) =>
	( { left, top, right: left + width, bottom: top + height, width, height, x: left, y: top } ) as DOMRect;

describe( 'subscribeStructureFilterPopoverAnchorPosition', () => {
	let navigator: HTMLElement;
	let button: HTMLElement;
	let navigatorLeft: number;

	beforeAll( () => {
		global.ResizeObserver ??= class {
			observe() {}
			disconnect() {}
			unobserve() {}
		} as unknown as typeof ResizeObserver;
	} );

	beforeEach( () => {
		navigatorLeft = 900;
		navigator = document.createElement( 'div' );
		navigator.id = 'elementor-navigator';
		button = document.createElement( 'button' );
		navigator.appendChild( button );
		document.body.appendChild( navigator );

		jest.spyOn( document.documentElement, 'clientWidth', 'get' ).mockReturnValue( 1600 );
		jest.spyOn( navigator, 'getBoundingClientRect' ).mockImplementation( () =>
			rect( navigatorLeft, 100, 300, 600 )
		);
		jest.spyOn( button, 'getBoundingClientRect' ).mockImplementation( () =>
			rect( navigatorLeft + 250, 110, 24, 24 )
		);
	} );

	afterEach( () => {
		navigator.remove();
		jest.restoreAllMocks();
	} );

	const flushMutations = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

	it( 'should position the popover beside the Structure panel right away', () => {
		// Arrange.
		const onPosition = jest.fn();

		// Act.
		const unsubscribe = subscribeStructureFilterPopoverAnchorPosition( button, false, onPosition );

		// Assert.
		expect( onPosition ).toHaveBeenCalledTimes( 1 );
		expect( onPosition ).toHaveBeenCalledWith( { left: 900 - STRUCTURE_FILTER_POPOVER_WIDTH_PX - 8, top: 140 } );

		unsubscribe();
	} );

	it( 'should follow the Structure panel when it is dragged', async () => {
		// Arrange.
		const onPosition = jest.fn();
		const unsubscribe = subscribeStructureFilterPopoverAnchorPosition( button, false, onPosition );

		// Act.
		navigatorLeft = 700;
		navigator.style.left = '700px';
		await flushMutations();

		// Assert.
		expect( onPosition ).toHaveBeenLastCalledWith( {
			left: 700 - STRUCTURE_FILTER_POPOVER_WIDTH_PX - 8,
			top: 140,
		} );

		unsubscribe();
	} );

	it( 'should not report the same position twice, and should stop after unsubscribing', async () => {
		// Arrange.
		const onPosition = jest.fn();
		const unsubscribe = subscribeStructureFilterPopoverAnchorPosition( button, false, onPosition );

		// Act.
		navigator.style.zIndex = '2';
		await flushMutations();
		unsubscribe();
		navigatorLeft = 500;
		navigator.style.left = '500px';
		window.dispatchEvent( new Event( 'resize' ) );
		await flushMutations();

		// Assert.
		expect( onPosition ).toHaveBeenCalledTimes( 1 );
	} );
} );
