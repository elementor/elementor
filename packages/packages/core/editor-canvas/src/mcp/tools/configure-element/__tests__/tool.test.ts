import {
  getContainer,
  getWidgetsCache,
  reconcileInitialChildren,
} from '@elementor/editor-elements';

import {
  doUpdateElementProperty,
  UnsupportedPropertyError,
} from '../../../utils/do-update-element-property';
import { initConfigureElementTool } from '../tool';

jest.mock( '@elementor/editor-elements', () => ( {
  getContainer: jest.fn(),
  getWidgetsCache: jest.fn(),
  reconcileInitialChildren: jest.fn(),
} ) );

jest.mock( '@elementor/editor-mcp', () => ( {
  dispatchMcpStylesAppliedEvent: jest.fn(),
} ) );

jest.mock( '@elementor/editor-props', () => ( {
  Schema: {
    isPropKeyConfigurable:
      jest.requireActual( '@elementor/editor-props' ).Schema.isPropKeyConfigurable,
  },
} ) );

jest.mock( '../prompt', () => ( {
  CONFIGURE_ELEMENT_GUIDE_URI: 'configure-element-guide-uri',
  generatePrompt: () => '',
} ) );

jest.mock( '../../../resources/widgets-schema-resource', () => ( {
  WIDGET_SCHEMA_URI: 'elementor://widgets/schema/{widgetType}',
} ) );

jest.mock( '../../../resources/dynamic-tags-resource', () => ( {
  DYNAMIC_TAGS_URI: 'elementor://dynamic-tags',
} ) );

jest.mock( '../../../utils/resolve-canonical-prop-name', () => ( {
  resolveCanonicalPropKeys: ( _elementType: string, props: Record< string, unknown > ) => props,
} ) );

jest.mock( '../../../utils/convert-css-to-atomic', () => ( {
  convertCssToAtomic: jest.fn().mockResolvedValue( { props: {}, customCss: '' } ),
} ) );

jest.mock( '../../../utils/do-update-element-property', () => ( {
  ...jest.requireActual( '../../../utils/do-update-element-property' ),
  doUpdateElementProperty: jest.fn(),
} ) );

const ELEMENT_ID = 'el-1';
const ELEMENT_TYPE = 'e-youtube';

type Handler = ( params: {
  elementId: string;
  elementType: string;
  propertiesToChange: Record< string, unknown >;
  style: Record< string, string | null >;
} ) => Promise< { success: boolean; warnings?: string } >;

const getHandler = (): Handler => {
  const addTool = jest.fn();
  initConfigureElementTool( { addTool, resource: jest.fn() } as never );
  return addTool.mock.calls[ 0 ][ 0 ].handler;
};

describe( 'configure-element handler unsupported props', () => {
  beforeEach( () => {
    jest.mocked( getWidgetsCache ).mockReturnValue( {
      [ ELEMENT_TYPE ]: { atomic_props_schema: { title: { key: 'title' } } },
    } as never );
    jest.mocked( getContainer ).mockReturnValue( {
      settings: { get: () => ELEMENT_TYPE },
    } as never );
    jest.mocked( doUpdateElementProperty ).mockReset();
  } );

  it( 'skips an unsupported prop, reports it in warnings, and still applies supported props', async () => {
    // Arrange
    jest.mocked( doUpdateElementProperty ).mockImplementation( ( { propertyName } ) => {
      if ( 'link' === propertyName ) {
        throw new UnsupportedPropertyError( ELEMENT_TYPE, 'link', [ 'title' ] );
      }
    } );
    const handler = getHandler();

    // Act
    const result = await handler( {
      elementId: ELEMENT_ID,
      elementType: ELEMENT_TYPE,
      propertiesToChange: {
        title: { $$type: 'string', value: 'Hi' },
        link: { $$type: 'link', value: {} },
      },
      style: {},
    } );

    // Assert
    expect( result.success ).toBe( true );
    expect( result.warnings ).toContain( 'link' );
    expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 2 );
  } );

  it( 'returns no warnings when every prop is supported', async () => {
    // Arrange
    jest.mocked( doUpdateElementProperty ).mockImplementation( () => undefined );
    const handler = getHandler();

    // Act
    const result = await handler( {
      elementId: ELEMENT_ID,
      elementType: ELEMENT_TYPE,
      propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
      style: {},
    } );

    // Assert
    expect( result.success ).toBe( true );
    expect( result.warnings ).toBeUndefined();
  } );

  it( 'rethrows non-UnsupportedPropertyError failures', async () => {
    // Arrange
    jest.mocked( doUpdateElementProperty ).mockImplementation( () => {
      throw new Error( 'Invalid PropValue' );
    } );
    const handler = getHandler();

    // Act & Assert
    await expect(
      handler( {
        elementId: ELEMENT_ID,
        elementType: ELEMENT_TYPE,
        propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
        style: {},
      } )
    ).rejects.toThrow( /Invalid PropValue/ );
  } );
} );

describe( 'configure-element handler sensitive props', () => {
  beforeEach( () => {
    jest.mocked( getWidgetsCache ).mockReturnValue( {
      [ ELEMENT_TYPE ]: {
        atomic_props_schema: {
          title: { key: 'string', kind: 'plain', settings: {}, meta: {} },
          api_key: { key: 'string', kind: 'plain', settings: {}, meta: { sensitive: true } },
        },
      },
    } as never );
    jest.mocked( getContainer ).mockReturnValue( {
      settings: { get: () => ELEMENT_TYPE },
    } as never );
    jest.mocked( doUpdateElementProperty ).mockReset();
  } );

  it( 'rejects a write to a sensitive prop', async () => {
    // Arrange
    const handler = getHandler();

    // Act & Assert
    await expect(
      handler( {
        elementId: ELEMENT_ID,
        elementType: ELEMENT_TYPE,
        propertiesToChange: { api_key: { $$type: 'string', value: 'secret' } },
        style: {},
      } )
    ).rejects.toThrow( 'Not allowed to update api_key' );

    expect( doUpdateElementProperty ).not.toHaveBeenCalled();
  } );

  it( 'still writes non sensitive props', async () => {
    // Arrange
    jest.mocked( doUpdateElementProperty ).mockImplementation( () => undefined );
    const handler = getHandler();

    // Act
    const result = await handler( {
      elementId: ELEMENT_ID,
      elementType: ELEMENT_TYPE,
      propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
      style: {},
    } );

    // Assert
    expect( result.success ).toBe( true );
    expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
  } );
} );

describe( 'configure-element handler V3 elements', () => {
  it( 'rejects a widget without atomic_props_schema', async () => {
    // Arrange
    jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
    jest.mocked( getContainer ).mockReturnValue( {
      settings: { get: () => 'heading' },
    } as never );
    jest.mocked( doUpdateElementProperty ).mockReset();
    const handler = getHandler();

    // Act & Assert
    await expect(
      handler( {
        elementId: ELEMENT_ID,
        elementType: 'heading',
        propertiesToChange: {},
        style: {},
      } )
    ).rejects.toThrow( 'This tool does not support V3 elements. Element type: heading' );

    expect( doUpdateElementProperty ).not.toHaveBeenCalled();
  } );
} );

describe( 'configure-element handler Submenu entitlement', () => {
  const ENTRY_TYPE = 'e-menu-entry';

  const givenEntry = ( { submenuOn, locked }: { submenuOn: boolean; locked: boolean } ) => {
    jest.mocked( getWidgetsCache ).mockReturnValue( {
      [ ENTRY_TYPE ]: {
        atomic_props_schema: { submenu: { key: 'boolean', kind: 'plain', settings: {}, meta: {} } },
      },
    } as never );
    jest.mocked( getContainer ).mockReturnValue( {
      settings: {
        get: ( key: string ) => ( 'widgetType' === key ? ENTRY_TYPE : undefined ),
      },
      type: ENTRY_TYPE,
      model: {
        get: ( key: string ) =>
          'meta' === key ? { submenu_entitlement: { locked } } : undefined,
      },
      __submenuOn: submenuOn,
    } as never );
    jest.mocked( doUpdateElementProperty ).mockReset();
  };

  it( 'leaves the Submenu off when Submenu creation is locked, and reports it as a warning', async () => {
    // Arrange
    givenEntry( { submenuOn: false, locked: true } );
    const handler = getHandler();

    // Act
    const result = await handler( {
      elementId: ELEMENT_ID,
      elementType: ENTRY_TYPE,
      propertiesToChange: { submenu: { $$type: 'boolean', value: true } },
      style: {},
    } );

    // Assert
    expect( doUpdateElementProperty ).not.toHaveBeenCalled();
    expect( result.warnings ).toMatch( /Submenu creation is not available on this license/ );
  } );

  it( 'keeps an existing Submenu editable when locked', async () => {
    // Arrange
    givenEntry( { submenuOn: true, locked: true } );
    const handler = getHandler();

    // Act
    const result = await handler( {
      elementId: ELEMENT_ID,
      elementType: ENTRY_TYPE,
      propertiesToChange: { submenu: { $$type: 'boolean', value: false } },
      style: {},
    } );

    // Assert
    expect( result.success ).toBe( true );
    expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
  } );

  it( 'turns the Submenu on when not locked', async () => {
    // Arrange
    givenEntry( { submenuOn: false, locked: false } );
    const handler = getHandler();

    // Act
    const result = await handler( {
      elementId: ELEMENT_ID,
      elementType: ENTRY_TYPE,
      propertiesToChange: { submenu: { $$type: 'boolean', value: true } },
      style: {},
    } );

    // Assert
    expect( result.success ).toBe( true );
    expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
  } );
} );

describe( 'configure-element handler Submenu layer sync', () => {
  const ENTRY_TYPE = 'e-menu-entry';
  const SUBMENU_CONFIG = {
    children_dependencies: [
      { child_type: 'e-menu-submenu-trigger' },
      { child_type: 'e-menu-submenu' },
    ],
  };

  const givenEntry = ( children: unknown[] ) => {
    jest.mocked( getWidgetsCache ).mockReturnValue( {
      [ ENTRY_TYPE ]: {
        atomic_props_schema: { submenu: { key: 'boolean', kind: 'plain', settings: {}, meta: {} } },
        config: SUBMENU_CONFIG,
      },
    } as never );
    jest.mocked( getContainer ).mockReturnValue( {
      id: ELEMENT_ID,
      settings: { get: ( key: string ) => ( key === 'widgetType' ? ENTRY_TYPE : undefined ) },
      type: ENTRY_TYPE,
      model: {
        get: ( key: string ) =>
          'meta' === key ? { submenu_entitlement: { locked: false } } : undefined,
        get_children: () => children,
      },
    } as never );
    jest.mocked( doUpdateElementProperty ).mockReset();
    jest.mocked( reconcileInitialChildren ).mockReset();
  };

  it( 'reconciles the entry layers after the Submenu setting is written', async () => {
    // Arrange
    givenEntry( [ { elType: 'e-menu-item' } ] );
    const handler = getHandler();

    // Act
    await handler( {
      elementId: ELEMENT_ID,
      elementType: ENTRY_TYPE,
      propertiesToChange: { submenu: { $$type: 'boolean', value: true } },
      style: {},
    } );

    // Assert
    expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
    expect( reconcileInitialChildren ).toHaveBeenCalledWith(
      expect.objectContaining( {
        elementId: ELEMENT_ID,
        elementConfig: SUBMENU_CONFIG,
        attributes: expect.objectContaining( {
          elements: [ { elType: 'e-menu-item' } ],
          settings: expect.objectContaining( { submenu: { $$type: 'boolean', value: true } } ),
        } ),
      } )
    );
  } );

  it( 'does not reconcile layers when the write is not the Submenu setting', async () => {
    // Arrange
    givenEntry( [ { elType: 'e-menu-item' } ] );
    const handler = getHandler();

    // Act
    await handler( {
      elementId: ELEMENT_ID,
      elementType: ENTRY_TYPE,
      propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
      style: {},
    } );

    // Assert
    expect( reconcileInitialChildren ).not.toHaveBeenCalled();
  } );
} );
