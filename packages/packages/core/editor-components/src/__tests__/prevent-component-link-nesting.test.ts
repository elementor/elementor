import { createHooksRegistry, createMockElement, setupHooksRegistry } from 'test-utils';
import {
	getAnchoredAncestorId,
	isElementAnchored,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';
import { notify } from '@elementor/editor-notifications';
import { __getState as getState } from '@elementor/store';

import {
	initComponentLinkNestingPrevention,
	resetLoadedComponentElements,
	resolveComponentNestingFlags,
	syncComponentNestingFlags,
} from '../prevent-component-link-nesting';
import { slice } from '../store/extensible-slice';
import { SLICE_NAME } from '../store/store';
import { initialState } from '../store/store-types';
import { type PublishedComponent, type UnpublishedComponent } from '../types';

jest.mock( '@elementor/editor-notifications', () => ( {
	notify: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	isElementAnchored: jest.fn(),
	getAnchoredAncestorId: jest.fn(),
} ) );

jest.mock( '@elementor/store', () => ( {
	...jest.requireActual( '@elementor/store' ),
	__getState: jest.fn(),
} ) );

const CREATE_COMMAND = 'document/elements/create';
const MOVE_COMMAND = 'document/elements/move';
const PASTE_COMMAND = 'document/elements/paste';

const mockGetState = getState as jest.Mock;

let nextId = 0;

function createElement(
	type: string,
	children: V1Element[] = [],
	settings: Record< string, unknown > = {}
): V1Element {
	const isWidget = type === 'e-component';
	const element = createMockElement( {
		model: {
			id: `${ type }-${ nextId++ }`,
			elType: isWidget ? 'widget' : type,
			...( isWidget ? { widgetType: type } : {} ),
		},
		settings: settings as Parameters< typeof createMockElement >[ 0 ][ 'settings' ],
		children,
	} );

	children.forEach( ( child ) => {
		child.parent = element;
	} );

	return element;
}

function componentModel( componentId: number | string, overrides: unknown[] = [] ) {
	return {
		elType: 'widget',
		widgetType: 'e-component',
		settings: {
			component_instance: {
				$$type: 'component-instance',
				value: {
					component_id: { $$type: 'number', value: componentId },
					...( overrides.length ? { overrides: { $$type: 'overrides', value: overrides } } : {} ),
				},
			},
		},
		elements: [],
	};
}

function linkedSetting( url = 'https://example.com' ) {
	return {
		$$type: 'link',
		value: {
			destination: { $$type: 'url', value: url },
		},
	};
}

function setupStore( data: PublishedComponent[] = [], unpublishedData: UnpublishedComponent[] = [] ) {
	mockGetState.mockReturnValue( {
		[ SLICE_NAME ]: {
			data,
			unpublishedData,
		},
	} );
}

function setClipboard( elements: unknown[] ) {
	( window as unknown as { elementorCommon: unknown } ).elementorCommon = {
		storage: { get: () => ( { clipboard: { elements } } ) },
	};
}

describe( 'prevent component link/menu nesting', () => {
	const hooksRegistry = createHooksRegistry();

	const isAllowed = ( command: string, args: unknown ) => hooksRegistry.getByCommand( command )?.apply( args );

	beforeEach( () => {
		jest.clearAllMocks();
		resetLoadedComponentElements();
		jest.mocked( isElementAnchored ).mockReturnValue( false );
		jest.mocked( getAnchoredAncestorId ).mockReturnValue( null );
		setupStore();
		setupHooksRegistry( hooksRegistry );
		initComponentLinkNestingPrevention();
	} );

	describe( 'create (click / drag from Components panel)', () => {
		it( 'blocks adding a published Menu component inside a linked container with Menu notice', () => {
			// Arrange
			setupStore( [
				{
					id: 426,
					uid: 'u-426',
					name: 'Menu Comp',
					hasMenu: true,
					hasMenuOutsideSubmenus: true,
					hasLink: true,
				},
			] );
			const linkedDiv = createElement( 'e-div-block' );
			jest.mocked( isElementAnchored ).mockImplementation( ( id ) => id === linkedDiv.id );

			// Act
			const allowed = isAllowed( CREATE_COMMAND, { container: linkedDiv, model: componentModel( 426 ) } );

			// Assert
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'menu-in-link-blocked' } ) );
		} );

		it( 'blocks adding a published Linked component inside a linked container with link notice', () => {
			// Arrange
			setupStore( [
				{
					id: 427,
					uid: 'u-427',
					name: 'Link Comp',
					hasMenu: false,
					hasMenuOutsideSubmenus: false,
					hasLink: true,
				},
			] );
			const linkedDiv = createElement( 'e-div-block' );
			jest.mocked( isElementAnchored ).mockImplementation( ( id ) => id === linkedDiv.id );

			// Act
			const allowed = isAllowed( CREATE_COMMAND, { container: linkedDiv, model: componentModel( 427 ) } );

			// Assert
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'create-in-link-blocked' } ) );
		} );

		it( 'allows adding a plain component inside a linked container', () => {
			// Arrange
			setupStore( [
				{
					id: 428,
					uid: 'u-428',
					name: 'Plain Comp',
					hasMenu: false,
					hasMenuOutsideSubmenus: false,
					hasLink: false,
				},
			] );
			const linkedDiv = createElement( 'e-div-block' );
			jest.mocked( isElementAnchored ).mockImplementation( ( id ) => id === linkedDiv.id );

			// Act
			const allowed = isAllowed( CREATE_COMMAND, { container: linkedDiv, model: componentModel( 428 ) } );

			// Assert
			expect( allowed ).toBe( true );
			expect( notify ).not.toHaveBeenCalled();
		} );

		it( 'blocks adding a Menu component inside another Menu, but allows inside a Submenu', () => {
			// Arrange
			setupStore( [
				{
					id: 429,
					uid: 'u-429',
					name: 'Menu Comp',
					hasMenu: true,
					hasMenuOutsideSubmenus: true,
					hasLink: false,
				},
			] );
			const menuItem = createElement( 'e-menu-item' );
			const submenu = createElement( 'e-menu-submenu' );
			createElement( 'e-menu', [ menuItem, submenu ] );

			// Act
			const inMenu = isAllowed( CREATE_COMMAND, { container: menuItem, model: componentModel( 429 ) } );
			const inSubmenu = isAllowed( CREATE_COMMAND, { container: submenu, model: componentModel( 429 ) } );

			// Assert
			expect( inMenu ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'menu-in-menu-blocked' } ) );
			expect( inSubmenu ).toBe( true );
		} );

		it( 'blocks adding an unpublished component containing a Menu inside a linked container', () => {
			// Arrange
			setupStore(
				[],
				[
					{
						uid: 'unpub-menu',
						name: 'Unpublished Menu',
						elements: [ { id: 'm1', elType: 'e-menu', settings: {}, elements: [] } as V1ElementData ],
					},
				]
			);
			const linkedDiv = createElement( 'e-div-block' );
			jest.mocked( isElementAnchored ).mockImplementation( ( id ) => id === linkedDiv.id );

			// Act
			const allowed = isAllowed( CREATE_COMMAND, {
				container: linkedDiv,
				model: componentModel( 'unpub-menu' ),
			} );

			// Assert
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'menu-in-link-blocked' } ) );
		} );
	} );

	describe( 'move & paste', () => {
		it( 'blocks moving a container holding a Menu component into a linked container', () => {
			// Arrange
			setupStore( [
				{
					id: 500,
					uid: 'u-500',
					name: 'Menu Comp',
					hasMenu: true,
					hasMenuOutsideSubmenus: true,
					hasLink: false,
				},
			] );
			const comp = createElement( 'e-component', [], componentModel( 500 ).settings );
			const wrapper = createElement( 'e-flexbox', [ comp ] );
			const linkedDiv = createElement( 'e-div-block' );
			jest.mocked( isElementAnchored ).mockImplementation( ( id ) => id === linkedDiv.id );

			// Act
			const allowed = isAllowed( MOVE_COMMAND, { container: wrapper, target: linkedDiv } );

			// Assert
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'menu-in-link-blocked' } ) );
		} );

		it( 'blocks pasting a component with an instance link override into a linked container', () => {
			// Arrange
			setupStore( [
				{
					id: 501,
					uid: 'u-501',
					name: 'Button Comp',
					hasMenu: false,
					hasMenuOutsideSubmenus: false,
					hasLink: false,
				},
			] );
			setClipboard( [
				componentModel( 501, [
					{
						$$type: 'override',
						value: {
							override_key: 'btn-link',
							override_value: linkedSetting( 'https://example.com/override' ),
						},
					},
				] ),
			] );
			const linkedDiv = createElement( 'e-div-block' );
			jest.mocked( isElementAnchored ).mockImplementation( ( id ) => id === linkedDiv.id );

			// Act
			const allowed = isAllowed( PASTE_COMMAND, { container: linkedDiv, storageType: 'localstorage' } );

			// Assert
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'paste-in-link-blocked' } ) );
		} );

		it( 'blocks pasting a linked container wrapping a linked component onto an unlinked target', () => {
			// Arrange
			setupStore( [
				{
					id: 502,
					uid: 'u-502',
					name: 'Linked Comp',
					hasMenu: false,
					hasMenuOutsideSubmenus: false,
					hasLink: true,
				},
			] );
			setClipboard( [
				{
					elType: 'e-div-block',
					settings: { link: linkedSetting( 'https://example.com/outer' ) },
					elements: [ componentModel( 502 ) ],
				},
			] );
			const unlinkedDiv = createElement( 'e-div-block' );

			// Act
			const allowed = isAllowed( PASTE_COMMAND, { container: unlinkedDiv, storageType: 'localstorage' } );

			// Assert
			expect( allowed ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'paste-in-link-blocked' } ) );
		} );
	} );

	describe( 'nested components, cycles, and in-session edits', () => {
		it( 'resolves nested components safely without infinite recursion on cycles', () => {
			// Arrange
			syncComponentNestingFlags( 10, [ componentModel( 11 ) as unknown as V1ElementData ] );
			syncComponentNestingFlags( 11, [
				componentModel( 10 ) as unknown as V1ElementData,
				{ id: 'm1', elType: 'e-menu', settings: {}, elements: [] } as V1ElementData,
			] );

			// Act
			const flags = resolveComponentNestingFlags( 10 );

			// Assert
			expect( flags ).toEqual( {
				hasMenu: true,
				hasMenuOutsideSubmenus: true,
				hasLink: false,
			} );
		} );

		it( 'allows instance override that clears an overridable origin link when elements are loaded', () => {
			// Arrange
			syncComponentNestingFlags( 20, [
				{
					id: 'btn',
					elType: 'widget',
					widgetType: 'e-button',
					settings: {
						link: {
							$$type: 'overridable',
							value: {
								override_key: 'btn-link',
								origin_value: linkedSetting( 'https://example.com/origin' ),
							},
						},
					},
					elements: [],
				} as V1ElementData,
			] );

			// Act
			const flagsWithOrigin = resolveComponentNestingFlags( 20 );
			const flagsCleared = resolveComponentNestingFlags( 20, { 'btn-link': null } );

			// Assert
			expect( flagsWithOrigin.hasLink ).toBe( true );
			expect( flagsCleared.hasLink ).toBe( false );
		} );
	} );

	describe( 'deriving nesting flags when publishing unpublished components', () => {
		it( 'derives hasMenu and hasLink from a nested e-component when publishing an unpublished component', () => {
			// Arrange
			const stateWithUnpublished = {
				...initialState,
				data: [
					{
						id: 700,
						uid: 'u-700',
						name: 'Inner Menu Component',
						hasMenu: true,
						hasMenuOutsideSubmenus: true,
						hasLink: true,
					},
				],
				unpublishedData: [
					{
						uid: 'u-outer',
						name: 'Outer Component',
						elements: [ componentModel( 700 ) as unknown as V1ElementData ],
					},
				],
			};

			// Act
			const nextState = slice.reducer(
				stateWithUnpublished,
				slice.actions.add( {
					id: 701,
					uid: 'u-outer',
					name: 'Outer Component',
				} )
			);

			// Assert
			const published = nextState.data.find( ( item ) => item.uid === 'u-outer' );
			expect( published?.hasMenu ).toBe( true );
			expect( published?.hasMenuOutsideSubmenus ).toBe( true );
			expect( published?.hasLink ).toBe( true );
		} );

		it( 'derives hasLink from an overridable link prop origin_value when publishing an unpublished component', () => {
			// Arrange
			const stateWithUnpublished = {
				...initialState,
				unpublishedData: [
					{
						uid: 'u-overridable-link',
						name: 'Overridable Link Component',
						elements: [
							{
								id: 'btn-1',
								elType: 'widget',
								widgetType: 'e-button',
								settings: {
									link: {
										$$type: 'overridable',
										value: {
											override_key: 'btn-link',
											origin_value: linkedSetting( 'https://example.com/origin' ),
										},
									},
								},
								elements: [],
							} as V1ElementData,
						],
					},
				],
			};

			// Act
			const nextState = slice.reducer(
				stateWithUnpublished,
				slice.actions.add( {
					id: 702,
					uid: 'u-overridable-link',
					name: 'Overridable Link Component',
				} )
			);

			// Assert
			const published = nextState.data.find( ( item ) => item.uid === 'u-overridable-link' );
			expect( published?.hasLink ).toBe( true );
			expect( published?.hasMenu ).toBeUndefined();
		} );
	} );
} );
