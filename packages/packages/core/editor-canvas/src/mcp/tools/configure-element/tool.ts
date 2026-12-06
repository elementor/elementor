import {
  getContainer,
  getWidgetsCache,
  reconcileInitialChildren,
} from '@elementor/editor-elements';
import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { dispatchMcpStylesAppliedEvent } from '@elementor/editor-mcp';
import { type PropValue, Schema } from '@elementor/editor-props';

import { DYNAMIC_TAGS_URI } from '../../resources/dynamic-tags-resource';
import { WIDGET_SCHEMA_URI } from '../../resources/widgets-schema-resource';
import { convertCssToAtomic } from '../../utils/convert-css-to-atomic';
import {
  doUpdateElementProperty,
  UnsupportedPropertyError,
} from '../../utils/do-update-element-property';
import { resolveCanonicalPropKeys } from '../../utils/resolve-canonical-prop-name';
import { CONFIGURE_ELEMENT_GUIDE_URI, generatePrompt } from './prompt';
import { inputSchema as schema, outputSchema } from './schema';

export const initConfigureElementTool = ( reg: MCPRegistryEntry ) => {
  const { addTool, resource } = reg;

  resource(
    'configure-element-guide',
    CONFIGURE_ELEMENT_GUIDE_URI,
    {
      title: 'Configure Element Guide',
      description: 'Detailed guide for using the configure-element tool',
      mimeType: 'text/plain',
    },
    async ( uri: URL ) => ( {
      contents: [ { uri: uri.href, mimeType: 'text/plain', text: generatePrompt() } ],
    } )
  );

  addTool( {
    name: 'configure-element',
    description:
      "Configure an existing V4 element's properties and styles. Read the guide resource before use.",
    schema,
    outputSchema,
    requiredResources: [
      { description: 'Widgets schema', uri: WIDGET_SCHEMA_URI },
      { description: 'Configure element guide', uri: CONFIGURE_ELEMENT_GUIDE_URI },
      { description: 'Dynamic tags catalog', uri: DYNAMIC_TAGS_URI },
    ],
    handler: async ( { elementId, propertiesToChange, elementType, style } ) => {
      const widgetData = getWidgetsCache()?.[ elementType ];
      if ( ! widgetData ) {
        throw new Error(
          `Unknown element type: ${ elementType }. Check the available-widgets resource for valid types.`
        );
      }
      const container = getContainer( elementId );
      if ( ! container ) {
        throw new Error( `Element with id ${ elementId } not found` );
      }
      const isElementTypeMatchingId =
        container.settings.get( 'widgetType' ) === elementType ||
        ( container as Record< string, unknown > ).type === elementType;
      if ( ! isElementTypeMatchingId ) {
        throw new Error( `Element with ID ${ elementId } is not of type ${ elementType }` );
      }
      if ( ! widgetData.atomic_props_schema ) {
        throw new Error( `This tool does not support V3 elements. Element type: ${ elementType }` );
      }
      const propertiesToUpdate = resolveCanonicalPropKeys( elementType, propertiesToChange );
      const toUpdate = Object.entries( propertiesToUpdate );
      const skippedProps: string[] = [];
      const skippedLockedProps: string[] = [];
      for ( const [ propertyName, propertyValue ] of toUpdate as [ string, PropValue ][] ) {
        if (
          ! Schema.isPropKeyConfigurable(
            propertyName,
            widgetData.atomic_props_schema[ propertyName ]
          )
        ) {
          throw new Error( `Not allowed to update ${ propertyName }` );
        }
        if ( isSubmenuTurnedOnWhileLocked( container, elementType, propertyName, propertyValue ) ) {
          skippedLockedProps.push( propertyName );
          continue;
        }
        try {
          doUpdateElementProperty( {
            elementId,
            elementType,
            propertyName,
            propertyValue,
          } );
        } catch ( error ) {
          if ( error instanceof UnsupportedPropertyError ) {
            skippedProps.push( error.propertyName );
            continue;
          }
          const errorMessage = createUpdateErrorMessage( {
            propertyName,
            elementId,
            elementType,
            error: error as Error,
            propertyType: 'prop',
          } );
          throw new Error( errorMessage );
        }
      }
      if ( isSubmenuChanged( elementType, propertiesToUpdate ) ) {
        reconcileSubmenuLayers( container, elementId, widgetData, propertiesToUpdate );
      }

      await applyStyleFromCss( { elementId, elementType, style } );
      const warnings = [
        skippedProps.length
          ? `Skipped unsupported props (not in the "${ elementType }" schema; other changes were applied): ${ skippedProps.join(
              ', '
            ) }.`
          : null,
        skippedLockedProps.length ? SUBMENU_LOCKED_MESSAGE : null,
      ].filter( Boolean );

      return {
        success: true,
        warnings: warnings.length ? warnings.join( ' ' ) : undefined,
      };
    },
  } );
};

const SUBMENU_LOCKED_MESSAGE = 'Submenu creation is not available on this license.';
const SUBMENU_PROP = 'submenu';
const ENTRY_TYPE = 'e-menu-entry';

function isSubmenuTurnedOnWhileLocked(
  container: unknown,
  elementType: string,
  propertyName: string,
  propertyValue: PropValue
): boolean {
  if ( ENTRY_TYPE !== elementType || SUBMENU_PROP !== propertyName ) {
    return false;
  }

  const entry = container as {
    model?: { get: ( key: string ) => unknown };
    settings?: { get: ( key: string ) => unknown };
  };
  const meta = entry.model?.get( 'meta' ) as
    | { submenu_entitlement?: { locked?: boolean } }
    | undefined;
  const isLocked = true === meta?.submenu_entitlement?.locked;
  const turnsOn = true === ( propertyValue as { value?: unknown } )?.value;
  const isOn =
    true === ( entry.settings?.get( SUBMENU_PROP ) as { value?: unknown } | undefined )?.value;

  return isLocked && turnsOn && ! isOn;
}

function isSubmenuChanged( elementType: string, properties: Record< string, unknown > ): boolean {
  return ENTRY_TYPE === elementType && SUBMENU_PROP in properties;
}

function reconcileSubmenuLayers(
  container: unknown,
  elementId: string,
  widgetData: { config?: unknown },
  properties: Record< string, unknown >
) {
  const entry = container as { model: { get_children?: () => unknown[] } };
  const children = entry.model.get_children?.() ?? [];

  reconcileInitialChildren( {
    elementId,
    elementConfig: widgetData.config as never,
    attributes: {
      elements: children as never,
      settings: properties as never,
    },
  } );
}

async function applyStyleFromCss( opts: {
  elementId: string;
  elementType: string;
  style: Record< string, string | null >;
} ) {
  const { elementId, elementType, style } = opts;
  if ( ! style || Object.keys( style ).length === 0 ) {
    return;
  }
  const { props, customCss } = await convertCssToAtomic( style );
  const styleValue: Record< string, unknown > = { ...props };
  if ( customCss ) {
    styleValue.custom_css = customCss;
  }
  if ( Object.keys( styleValue ).length === 0 ) {
    return;
  }
  try {
    doUpdateElementProperty( {
      elementId,
      elementType,
      propertyName: '_styles',
      propertyValue: styleValue,
      customCssWriteMode: 'merge-with-stored',
    } );

    dispatchMcpStylesAppliedEvent( { styleValue } );
  } catch ( error ) {
    throw new Error(
      createUpdateErrorMessage( {
        propertyName: '(style)',
        elementId,
        elementType,
        propertyType: 'style',
        error: error as Error,
      } )
    );
  }
}

function createUpdateErrorMessage( opts: {
  propertyName: string;
  elementId: string;
  elementType: string;
  error: Error;
  propertyType: 'prop' | 'style';
} ) {
  const { propertyName, elementId, elementType, error, propertyType } = opts;
  return `Failed to update property "${ propertyName }" on element "${ elementId }": ${
    error.message
  }.
${
  propertyType === 'prop'
    ? `
Check the element's PropType schema at the resource [${ WIDGET_SCHEMA_URI.replace(
        '{widgetType}',
        elementType
      ) }] for type "${ elementType }" to ensure the property exists and the value matches the expected PropType.
Now that you have this information, ensure you have the schema and try again.`
    : `
Provide styling as raw CSS via the "style" parameter (a flat map of CSS property → value). Declarations that cannot be converted are stored as the element custom CSS.`
};
}`;
}
