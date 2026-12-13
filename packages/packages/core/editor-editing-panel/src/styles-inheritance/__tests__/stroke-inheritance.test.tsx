import { createMockPropType, initMockStylesTransformersRegistry, renderWithTheme } from 'test-utils';
import {
	createPropsResolver,
	createTransformer,
	stylesInheritanceTransformersRegistry,
	styleTransformersRegistry,
} from '@elementor/editor-canvas';

import { normalizeInheritanceItem } from '../hooks/use-normalized-inheritance-chain-items';
import { initStylesInheritanceTransformers } from '../init-styles-inheritance-transformers';
import { type SnapshotPropValue } from '../types';

const STROKE_WIDTH = '1px';
const STROKE_COLOR = '#000000';

const strokePropType = createMockPropType( {
	kind: 'object',
	key: 'stroke',
	shape: {
		color: createMockPropType( { kind: 'plain', key: 'color' } ),
		width: createMockPropType( {
			kind: 'object',
			key: 'size',
			shape: {
				size: createMockPropType( { kind: 'plain', key: 'number' } ),
				unit: createMockPropType( { kind: 'plain', key: 'string' } ),
			},
		} ),
	},
} );

const strokeValue = {
	$$type: 'stroke',
	value: {
		color: {
			$$type: 'color',
			value: STROKE_COLOR,
		},
		width: {
			$$type: 'size',
			value: {
				size: 1,
				unit: 'px',
			},
		},
	},
};

const inheritanceItem = {
	style: { id: 'local-style', label: 'local' },
	provider: 'document-elements-1',
	variant: { meta: { breakpoint: 'desktop', state: null } },
	value: strokeValue,
} as SnapshotPropValue;

describe( 'stroke style origin value', () => {
	const supports = CSS.supports;

	beforeAll( () => {
		CSS.supports = () => true;

		initMockStylesTransformersRegistry();
		styleTransformersRegistry.register(
			'stroke',
			createTransformer( ( value: { width?: unknown; color?: unknown } ) => ( {
				'$$multi-props': true,
				value: {
					'-webkit-text-stroke': `${ value.width } ${ value.color }`,
					stroke: `${ value.color }`,
					'stroke-width': `${ value.width }`,
				},
			} ) )
		);
		initStylesInheritanceTransformers();
	} );

	afterAll( () => {
		CSS.supports = supports;
	} );

	it( 'should show the stroke width and color', async () => {
		// Arrange.
		const resolve = createPropsResolver( {
			transformers: stylesInheritanceTransformersRegistry,
			schema: { stroke: strokePropType },
		} );

		// Act.
		const normalized = await normalizeInheritanceItem( inheritanceItem, 0, 'stroke', resolve );
		const { container } = renderWithTheme( normalized.value );

		// Assert.
		expect( container ).toHaveTextContent( STROKE_WIDTH );
		expect( container ).toHaveTextContent( STROKE_COLOR );
		expect( container ).not.toHaveTextContent( '[object Object]' );
	} );
} );
