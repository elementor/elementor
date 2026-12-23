import { initCanvasMcp } from '../canvas-mcp';
import { initBreakpointsResource } from '../resources/breakpoints-resource';
import { initDeleteElementTool } from '../tools/delete-element/tool';
import { initFindIconsTool } from '../tools/find-icons/tool';

jest.mock( '@elementor/editor-props', () => ( {
	Schema: { setDynamicTagNamesResolver: jest.fn() },
} ) );

jest.mock( '../resources/available-widgets-resource', () => ( { initAvailableWidgetsResource: jest.fn() } ) );
jest.mock( '../resources/best-practices-resource', () => ( { initBestPracticesResource: jest.fn() } ) );
jest.mock( '../resources/breakpoints-resource', () => ( { initBreakpointsResource: jest.fn() } ) );
jest.mock( '../resources/document-structure-resource', () => ( { initDocumentStructureResource: jest.fn() } ) );
jest.mock( '../resources/dynamic-tags-resource', () => ( { initDynamicTagsResource: jest.fn() } ) );
jest.mock( '../resources/editor-state-resource', () => ( { initEditorStateResource: jest.fn() } ) );
jest.mock( '../resources/general-context-resource', () => ( { initGeneralContextResource: jest.fn() } ) );
jest.mock( '../resources/selected-element-resource', () => ( { initSelectedElementResource: jest.fn() } ) );
jest.mock( '../resources/widgets-schema-resource', () => ( { initWidgetsSchemaResource: jest.fn() } ) );
jest.mock( '../tools/build-composition/tool', () => ( { initBuildCompositionTool: jest.fn() } ) );
jest.mock( '../tools/configure-element/tool', () => ( { initConfigureElementTool: jest.fn() } ) );
jest.mock( '../tools/delete-element/tool', () => ( { initDeleteElementTool: jest.fn() } ) );
jest.mock( '../tools/find-icons/tool', () => ( { initFindIconsTool: jest.fn() } ) );
jest.mock( '../tools/get-page-structure/tool', () => ( { initGetPageStructureTool: jest.fn() } ) );
jest.mock( '../utils/resolve-dynamic-tag', () => ( { getDynamicTagNamesByCategories: jest.fn() } ) );

describe( 'initCanvasMcp', () => {
	it( 'should always register the find-icons tool', () => {
		// Arrange.
		const reg = { addTool: jest.fn() } as never;

		// Act.
		initCanvasMcp( reg, {} as never );

		// Assert.
		expect( initFindIconsTool ).toHaveBeenCalledWith( reg );
		expect( initDeleteElementTool ).toHaveBeenCalledWith( reg );
	} );

	it( 'should register the breakpoints resource on the canvas and interactions servers', () => {
		// Arrange.
		const canvasEntry = { name: 'canvas' } as never;
		const interactionsEntry = { name: 'interactions' } as never;

		// Act.
		initCanvasMcp( canvasEntry, interactionsEntry );

		// Assert.
		expect( initBreakpointsResource ).toHaveBeenCalledTimes( 2 );
		expect( initBreakpointsResource ).toHaveBeenCalledWith( canvasEntry );
		expect( initBreakpointsResource ).toHaveBeenCalledWith( interactionsEntry );
	} );
} );
