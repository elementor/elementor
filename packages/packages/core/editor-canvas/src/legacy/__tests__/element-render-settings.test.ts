import { type PropType } from '@elementor/editor-props';

import { settingsTransformersRegistry } from '../../settings-transformers-registry';
import { createTransformer } from '../../transformers/create-transformer';
import {
	addElementRenderSettings as withWidgetSettings,
	registerElementRenderSettingsResolver,
} from '../element-render-settings';

const NUMBER_PROP_TYPE = {
	kind: 'plain',
	key: 'number',
	default: { $$type: 'number', value: 2 },
	meta: {},
	settings: {},
} as PropType;

const STRING_PROP_TYPE = { kind: 'plain', key: 'string', default: null, meta: {}, settings: {} } as PropType;

describe( 'addElementRenderSettings', () => {
	let unregister: () => void = () => {};

	beforeAll( () => {
		settingsTransformersRegistry.register(
			'number',
			createTransformer( ( value: number ) => value )
		);
		settingsTransformersRegistry.register(
			'string',
			createTransformer( ( value: string ) => value )
		);
	} );

	afterEach( () => {
		unregister();
	} );

	it( "should resolve the element's widget settings, defaults included, next to its own settings", async () => {
		// Arrange.
		unregister = registerElementRenderSettingsResolver( ( elementId ) =>
			elementId === 'root'
				? {
						id: 'test/timer',
						schema: { duration: NUMBER_PROP_TYPE, message: STRING_PROP_TYPE },
						props: { message: { $$type: 'string', value: 'Done' } },
				  }
				: null
		);

		// Act.
		const settings = await withWidgetSettings( { tag: 'div' }, 'root' );

		// Assert.
		expect( settings ).toEqual( {
			tag: 'div',
			widget_settings: { id: 'test/timer', values: { duration: 2, message: 'Done' } },
		} );
	} );

	it( 'should return the same settings when nothing resolves', async () => {
		// Arrange.
		const original = { tag: 'div' };
		unregister = registerElementRenderSettingsResolver( () => null );

		// Act.
		const settings = await withWidgetSettings( original, 'root' );

		// Assert.
		expect( settings ).toBe( original );
	} );
} );
