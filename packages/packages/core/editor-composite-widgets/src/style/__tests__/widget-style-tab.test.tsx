import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import { ELEMENT_STYLE_CHANGE_EVENT, getElementType } from '@elementor/editor-elements';
import { type PropType } from '@elementor/editor-props';
import { act, fireEvent, screen, within } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import {
	type CompositeWidgetPreset,
	type CompositeWidgetPresetOption,
	type CompositeWidgetQuickEdit,
	type CompositeWidgetStyleSection,
} from '../../types';
import { createPartSnapshotReader, isPresetOverridden } from '../appearance/is-preset-overridden';
import { setPresetValue } from '../appearance/set-preset-value';
import { WidgetStyleTab } from '../widget-style-tab';

const REGISTERED_STYLE_PROP = 'gap';

const nextFrame = () => new Promise< void >( ( resolve ) => requestAnimationFrame( () => resolve() ) );

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement } = jest.requireActual( 'react' );

	const ProbeField = ( { label }: { label?: string } ) => {
		const { element } = actual.useElement();

		return createElement( 'div', null, `${ label } -> ${ element.id }` );
	};

	const StyleProviderProbe = ( {
		id,
		meta,
		children,
	}: {
		id: string | null;
		meta: { breakpoint: string | null };
		children: React.ReactNode;
	} ) => createElement( 'section', { 'aria-label': `Style ${ id } @ ${ meta.breakpoint }` }, children );

	const getElementLocalStyle = ( elementId: string ) => {
		const { getElementStyles } = jest.requireActual( '@elementor/editor-elements' );
		const [ styleId ] = Object.keys( getElementStyles( elementId ) ?? {} );

		return styleId ? { styleId, provider: null } : null;
	};

	return {
		...actual,
		getElementLocalStyle,
		StyleTab: () => createElement( 'div', null, 'Root style tab' ),
		StyleProvider: StyleProviderProbe,
		StyleInheritanceProvider: ( { children }: { children: React.ReactNode } ) => children,
		getStylesFieldComponent: ( propKey: string ) => ( propKey === 'gap' ? ProbeField : null ),
	};
} );

jest.mock( '@elementor/editor-responsive', () => ( {
	...jest.requireActual( '@elementor/editor-responsive' ),
	useActiveBreakpoint: () => 'tablet',
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementType: jest.fn(),
} ) );

jest.mock( '../appearance/set-preset-value' );
jest.mock( '../appearance/is-preset-overridden' );

const CLASSES_PROP_TYPE = { kind: 'plain', key: 'classes' } as PropType;
const LABEL_STYLE_ID = 'e-label-style';
const READ_PART_SNAPSHOT = () => null;

const presetOption = ( id: string, label: string ): CompositeWidgetPresetOption => ( {
	id,
	label,
	styles: {
		label: {
			variants: [
				{
					meta: { breakpoint: 'desktop', state: null },
					props: { color: { $$type: 'color', value: '#111111' } },
					custom_css: null,
				},
			],
		},
	},
} );

const LABEL_COLOR_PRESET: CompositeWidgetPreset = {
	id: 'label_color',
	label: 'Label color',
	default: 'light',
	options: [ presetOption( 'light', 'Light' ), presetOption( 'dark', 'Dark' ) ],
};

const VISIBLE_GAP_QUICK_EDIT: CompositeWidgetQuickEdit = {
	label: 'Gap',
	style_prop: REGISTERED_STYLE_PROP,
	targets: [ 'root' ],
};

const renderTab = (
	fixture: ClosedStructureFixture,
	quickEdit: CompositeWidgetQuickEdit[],
	presets: CompositeWidgetPreset[] = []
) => {
	renderTabWithSections( fixture, [
		...( presets.length ? [ { section: 'Appearance', fields: presets } ] : [] ),
		...( quickEdit.length ? [ { section: 'Quick edit', fields: quickEdit } ] : [] ),
	] );
};

const renderTabWithSections = ( fixture: ClosedStructureFixture, sections: CompositeWidgetStyleSection[] ) => {
	setCompositeWidgetDefinitions( {
		[ WIDGET_ID ]: { ...WIDGET_DEFINITION, style: { sections } },
	} );

	const element = { id: fixture.root.id, type: 'e-flexbox' };
	const elementType = createMockElementType( { key: 'e-flexbox', propsSchema: { classes: CLASSES_PROP_TYPE } } );

	renderWithTheme(
		<ElementProvider element={ element } elementType={ elementType } settings={ {} }>
			<WidgetStyleTab />
		</ElementProvider>
	);
};

describe( '<WidgetStyleTab />', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();

		jest.mocked( getElementType ).mockImplementation( ( type ) =>
			createMockElementType( { key: type, propsSchema: { classes: CLASSES_PROP_TYPE } } )
		);
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
		sessionStorage.clear();
	} );

	it( "should render a quick edit with the definition label, reading the first target's local style at the current breakpoint", () => {
		// Arrange
		fixture.label.model.set( 'styles', {
			[ LABEL_STYLE_ID ]: { id: LABEL_STYLE_ID, type: 'class', label: 'local', variants: [] },
		} );

		// Act
		renderTab( fixture, [ { label: 'Gap', style_prop: REGISTERED_STYLE_PROP, targets: [ 'label', 'root' ] } ] );

		// Assert
		expect( screen.getByText( 'Quick edit' ) ).toBeInTheDocument();
		expect( screen.getByText( `Gap -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'region', { name: `Style ${ LABEL_STYLE_ID } @ tablet` } ) ).toBeInTheDocument();
	} );

	it( "should read the first target's local style once a quick edit creates it", async () => {
		// Arrange
		renderTab( fixture, [ { label: 'Gap', style_prop: REGISTERED_STYLE_PROP, targets: [ 'label' ] } ] );

		// Act
		await act( async () => {
			fixture.label.model.set( 'styles', {
				[ LABEL_STYLE_ID ]: { id: LABEL_STYLE_ID, type: 'class', label: 'local', variants: [] },
			} );
			window.dispatchEvent( new CustomEvent( ELEMENT_STYLE_CHANGE_EVENT ) );
			await nextFrame();
		} );

		// Assert
		expect( screen.getByRole( 'region', { name: `Style ${ LABEL_STYLE_ID } @ tablet` } ) ).toBeInTheDocument();
	} );

	it( 'should skip missing target parts and read from the first present one', () => {
		// Act
		renderTab( fixture, [ { label: 'Gap', style_prop: REGISTERED_STYLE_PROP, targets: [ 'icon', 'root' ] } ] );

		// Assert
		expect( screen.getByText( `Gap -> ${ fixture.root.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'region', { name: 'Style null @ tablet' } ) ).toBeInTheDocument();
	} );

	it( 'should hide quick edits without a registered field or without any present target', () => {
		// Act
		renderTab( fixture, [
			{ label: 'Padding', style_prop: 'padding', targets: [ 'root' ] },
			{ label: 'Gap', style_prop: REGISTERED_STYLE_PROP, targets: [ 'icon' ] },
		] );

		// Assert
		expect( screen.queryByText( /^Padding/ ) ).not.toBeInTheDocument();
		expect( screen.queryByText( /^Gap/ ) ).not.toBeInTheDocument();
	} );

	it( 'should render no style sections when the definition has none', () => {
		// Act
		renderTab( fixture, [] );

		// Assert
		expect( screen.queryByRole( 'button', { name: / section$/ } ) ).not.toBeInTheDocument();
	} );

	it( 'should render each section in order, with its presets and quick edits in field order', () => {
		// Arrange
		jest.mocked( createPartSnapshotReader ).mockReturnValue( READ_PART_SNAPSHOT );
		jest.mocked( isPresetOverridden ).mockReturnValue( false );

		const sections: CompositeWidgetStyleSection[] = [
			{ section: 'Button', fields: [ LABEL_COLOR_PRESET ] },
			{
				section: 'Icon',
				fields: [
					{ label: 'Gap', style_prop: REGISTERED_STYLE_PROP, targets: [ 'root' ] },
					{ ...LABEL_COLOR_PRESET, id: 'icon_color', label: 'Icon color' },
				],
			},
		];

		// Act
		renderTabWithSections( fixture, sections );

		// Assert
		const sectionTitles = screen
			.getAllByRole( 'button', { name: / section$/ } )
			.map( ( button ) => button.textContent );
		const buttonSection = screen.getByLabelText( 'Button section content' );
		const iconSectionText = screen.getByLabelText( 'Icon section content' ).textContent ?? '';

		expect( sectionTitles ).toEqual( [ 'Button', 'Icon' ] );
		expect( within( buttonSection ).getByLabelText( 'Label color control' ) ).toBeInTheDocument();
		expect( iconSectionText.indexOf( `Gap -> ${ fixture.root.id }` ) ).toBe( 0 );
		expect( iconSectionText ).toContain( 'Icon color' );
	} );

	it( 'should skip a field that is both a preset and a quick edit', () => {
		// Arrange
		jest.mocked( createPartSnapshotReader ).mockReturnValue( READ_PART_SNAPSHOT );
		jest.mocked( isPresetOverridden ).mockReturnValue( false );

		const field = { ...LABEL_COLOR_PRESET, style_prop: REGISTERED_STYLE_PROP, targets: [ 'root' ] };

		// Act
		renderTabWithSections( fixture, [ { section: 'Button', fields: [ field ] } ] );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Button section' } ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Root style tab' ) ).toBeInTheDocument();
	} );

	it( "should show the root's own style tab only after Edit container is opened", () => {
		// Arrange
		renderTab( fixture, [ VISIBLE_GAP_QUICK_EDIT ] );

		// Act & Assert
		expect( screen.queryByText( 'Root style tab' ) ).not.toBeInTheDocument();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Edit container' } ) );

		// Assert
		expect( screen.getByText( 'Root style tab' ) ).toBeInTheDocument();
	} );

	it( 'should show the root style tab directly, without Edit container, when no style section is visible', () => {
		// Act
		renderTab( fixture, [] );

		// Assert
		expect( screen.getByText( 'Root style tab' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Edit container' } ) ).not.toBeInTheDocument();
	} );

	it( 'should drop a section with no visible field and keep the sections that have one', () => {
		// Arrange
		renderTabWithSections( fixture, [
			{ section: 'Icon', fields: [ { label: 'Padding', style_prop: 'padding', targets: [ 'root' ] } ] },
			{ section: 'Layout', fields: [ VISIBLE_GAP_QUICK_EDIT ] },
		] );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Icon section' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Layout section' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Edit container' } ) ).toBeInTheDocument();
	} );

	it( 'should hide a section once its quick edit target part is removed', async () => {
		// Arrange
		renderTabWithSections( fixture, [
			{ section: 'Label', fields: [ { label: 'Gap', style_prop: REGISTERED_STYLE_PROP, targets: [ 'label' ] } ] },
		] );
		expect( screen.getByRole( 'button', { name: 'Label section' } ) ).toBeInTheDocument();

		const { children: rootChildren = [] } = fixture.root;

		// Act
		await act( async () => {
			rootChildren.splice( rootChildren.indexOf( fixture.label ), 1 );
			window.dispatchEvent( new CustomEvent( ELEMENT_STYLE_CHANGE_EVENT ) );
			await nextFrame();
		} );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Label section' } ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Root style tab' ) ).toBeInTheDocument();
	} );

	describe( 'Appearance', () => {
		beforeEach( () => {
			jest.mocked( createPartSnapshotReader ).mockReturnValue( READ_PART_SNAPSHOT );
			jest.mocked( isPresetOverridden ).mockReturnValue( false );
		} );

		it( "should select the copy's stored option", () => {
			// Arrange
			fixture.root.model.set( 'widget', {
				id: WIDGET_ID,
				version: 1,
				values: { presets: { label_color: 'dark' } },
			} );

			// Act
			renderTab( fixture, [], [ LABEL_COLOR_PRESET ] );

			// Assert
			expect( screen.getByText( 'Appearance' ) ).toBeInTheDocument();
			expect( screen.getByRole( 'button', { name: 'Dark' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
			expect( screen.getByRole( 'button', { name: 'Light' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
		} );

		it( 'should select the preset default when the copy has no stored option', () => {
			// Act
			renderTab( fixture, [], [ LABEL_COLOR_PRESET ] );

			// Assert
			expect( screen.getByRole( 'button', { name: 'Light' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		} );

		it( 'should store a click on another option, and ignore a click on the active one', () => {
			// Arrange
			renderTab( fixture, [], [ LABEL_COLOR_PRESET ] );

			// Act
			fireEvent.click( screen.getByRole( 'button', { name: 'Dark' } ) );

			// Assert
			expect( setPresetValue ).toHaveBeenCalledTimes( 1 );
			expect( setPresetValue ).toHaveBeenCalledWith( {
				rootId: fixture.root.id,
				preset: LABEL_COLOR_PRESET,
				optionId: 'dark',
			} );
		} );

		it( 'should mark the preset Custom when a style above the widget layer overrides the active option', () => {
			// Arrange
			jest.mocked( isPresetOverridden ).mockReturnValue( true );

			// Act
			renderTab( fixture, [], [ LABEL_COLOR_PRESET ] );

			// Assert
			expect( screen.getByText( 'Custom' ) ).toBeInTheDocument();
			expect( createPartSnapshotReader ).toHaveBeenCalledWith( 'tablet' );
			expect( isPresetOverridden ).toHaveBeenCalledWith( {
				rootId: fixture.root.id,
				preset: LABEL_COLOR_PRESET,
				optionId: 'light',
				readPartSnapshot: READ_PART_SNAPSHOT,
			} );
		} );

		it( 'should use a select for four or more options', () => {
			// Arrange
			const preset = {
				...LABEL_COLOR_PRESET,
				options: [ 'a', 'b', 'c', 'd' ].map( ( id ) => presetOption( id, id.toUpperCase() ) ),
				default: 'c',
			};

			// Act
			renderTab( fixture, [], [ preset ] );

			// Assert
			expect( screen.getByRole( 'combobox', { name: 'Label color' } ) ).toHaveTextContent( 'C' );
		} );
	} );
} );
