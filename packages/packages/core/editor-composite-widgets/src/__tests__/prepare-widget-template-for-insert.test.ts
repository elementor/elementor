import { type V1ElementData } from '@elementor/editor-elements';

import { prepareWidgetTemplateForInsert } from '../prepare-widget-template-for-insert';
import { createIconButtonDefinition as createDefinition, GLOBAL_CLASS_ID } from './icon-button-definition-fixture';

function collectIds( element: V1ElementData ): string[] {
	return [ element.id, ...( element.elements ?? [] ).flatMap( collectIds ) ];
}

describe( 'prepareWidgetTemplateForInsert', () => {
	let idCounter = 0;

	beforeEach( () => {
		idCounter = 0;

		( window as unknown as { elementorCommon: unknown } ).elementorCommon = {
			helpers: { getUniqueId: () => `id${ ++idCounter }` },
		};
	} );

	afterEach( () => {
		delete ( window as unknown as { elementorCommon?: unknown } ).elementorCommon;
	} );

	it( 'assigns a new unique id to every node', () => {
		// Arrange.
		const definition = createDefinition();

		// Act.
		const result = prepareWidgetTemplateForInsert( definition );

		// Assert.
		const ids = collectIds( result );

		expect( ids ).toHaveLength( 3 );
		expect( new Set( ids ).size ).toBe( ids.length );
		expect( result.elements?.every( ( child ) => Array.isArray( child.elements ) ) ).toBe( true );
	} );

	it( 'adds no local styles and keeps global classes', () => {
		// Arrange.
		const definition = createDefinition();

		// Act.
		const result = prepareWidgetTemplateForInsert( definition );

		// Assert.
		expect( result.styles ).toBeUndefined();
		expect( result.elements?.some( ( child ) => child.styles ) ).toBe( false );
		expect( result.settings?.classes ).toEqual( { $$type: 'classes', value: [ GLOBAL_CLASS_ID ] } );
	} );

	it( 'stamps the widget marker with the preset defaults on the root only and keeps parts', () => {
		// Arrange.
		const definition = createDefinition();

		// Act.
		const result = prepareWidgetTemplateForInsert( definition );

		// Assert.
		expect( result.widget ).toEqual( {
			id: 'elementor/icon-button',
			version: 1,
			values: { presets: { button_style: 'filled' } },
		} );
		expect( result.part ).toBe( 'root' );
		expect( result.elements?.map( ( child ) => child.part ) ).toEqual( [ 'icon', 'label' ] );
		expect( result.elements?.some( ( child ) => 'widget' in child ) ).toBe( false );
	} );

	it( 'omits values for a definition without presets', () => {
		// Arrange.
		const definition = { ...createDefinition(), style: undefined };

		// Act.
		const result = prepareWidgetTemplateForInsert( definition );

		// Assert.
		expect( result.widget ).toEqual( { id: 'elementor/icon-button', version: 1 } );
	} );

	it( 'locks the structure of the root only', () => {
		// Act.
		const result = prepareWidgetTemplateForInsert( createDefinition() );

		// Assert.
		expect( result.structure_locked ).toBe( true );
		expect( result.elements?.some( ( child ) => 'structure_locked' in child ) ).toBe( false );
	} );

	it( 'locks every part except the root, and leaves slot content unlocked', () => {
		// Arrange.
		const definition = createDefinition();

		definition.template.elements?.push( {
			elType: 'e-flexbox',
			part: 'tab_content',
			slot: true,
			elements: [ { elType: 'widget', widgetType: 'e-heading' } ],
		} );

		// Act.
		const result = prepareWidgetTemplateForInsert( definition );

		// Assert.
		const [ icon, label, slot ] = result.elements ?? [];

		expect( result.isLocked ).toBeUndefined();
		expect( [ icon.isLocked, label.isLocked, slot.isLocked ] ).toEqual( [ true, true, true ] );
		expect( slot.elements?.[ 0 ].isLocked ).toBeUndefined();
	} );

	it( 'copies the template layer names and decorative flag onto each copy, separately', () => {
		// Arrange.
		const definition = createDefinition();
		const [ icon, label ] = definition.template.elements ?? [];

		icon.editor_settings = { title: 'Plan icon', decorative: true };
		label.editor_settings = { title: 'Plan label' };

		// Act.
		const first = prepareWidgetTemplateForInsert( definition );
		const second = prepareWidgetTemplateForInsert( definition );

		const [ firstIcon ] = first.elements ?? [];

		firstIcon.editor_settings = { ...firstIcon.editor_settings, title: 'Renamed' };

		// Assert.
		expect( first.elements?.map( ( child ) => child.editor_settings ) ).toEqual( [
			{ title: 'Renamed', decorative: true },
			{ title: 'Plan label' },
		] );
		expect( second.elements?.[ 0 ].editor_settings ).toEqual( { title: 'Plan icon', decorative: true } );
		expect( icon.editor_settings ).toEqual( { title: 'Plan icon', decorative: true } );
	} );

	it( 'does not mutate the definition template', () => {
		// Arrange.
		const definition = createDefinition();
		const snapshot = structuredClone( definition );

		// Act.
		prepareWidgetTemplateForInsert( definition );

		// Assert.
		expect( definition ).toEqual( snapshot );
	} );

	it( 'returns different ids on every insert', () => {
		// Arrange.
		const definition = createDefinition();

		// Act.
		const first = prepareWidgetTemplateForInsert( definition );
		const second = prepareWidgetTemplateForInsert( definition );

		// Assert.
		expect( collectIds( first ) ).not.toEqual( collectIds( second ) );
	} );
} );
