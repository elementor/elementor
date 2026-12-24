<?php
namespace Elementor\Modules\Ai;

use Elementor\User;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Preferences {

	const ENABLE_AI = 'elementor_enable_ai';

	/**
	 * Register actions and hooks.
	 *
	 * @return void
	 */
	public function register() {
		add_action( 'personal_options', function ( \WP_User $user ): void {
			$this->add_personal_options_settings( $user );
		} );

		add_action( 'personal_options_update', function ( $user_id ): void {
			$this->update_personal_options_settings( $user_id );
		} );

		add_action( 'edit_user_profile_update', function ( $user_id ): void {
			$this->update_personal_options_settings( $user_id );
		} );
	}

	/**
	 * Determine if AI features are enabled for a user.
	 *
	 * @param int $user_id - User ID.
	 *
	 * @return bool
	 */
	public static function is_ai_enabled( $user_id ) {
		return (bool) User::get_user_option_with_default( static::ENABLE_AI, $user_id, true );
	}

	/**
	 * Add settings to the "Personal Options".
	 *
	 * @param \WP_User $user - User object.
	 *
	 * @return void
	 */
	protected function add_personal_options_settings( \WP_User $user ) {
		if ( ! $this->has_permissions_to_edit_user( $user->ID ) ) {
			return;
		}

		$ai_value = User::get_user_option_with_default( static::ENABLE_AI, $user->ID, '1' );
		?>
			<tr>
				<th style="padding:0px">
		<h2><?php echo esc_html__( 'Elementor - AI', 'elementor' ); ?></h2>
				</th>
			</tr>
		<tr>
			<th>
					<label for="<?php echo esc_attr( static::ENABLE_AI ); ?>">
						<?php echo esc_html__( 'Status', 'elementor' ); ?>
					</label>
			</th>
				<td>
					<label for="<?php echo esc_attr( static::ENABLE_AI ); ?>">
						<input name="<?php echo esc_attr( static::ENABLE_AI ); ?>" id="<?php echo esc_attr( static::ENABLE_AI ); ?>" type="checkbox" value="1"<?php checked( '1', $ai_value ); ?> />
						<?php echo esc_html__( 'Enable Elementor AI functionality', 'elementor' ); ?>
					</label>
				</td>
			</tr>
		<?php
		if ( $this->should_show_ai_assistant_preference() ) {
			$is_assistant_disabled = (bool) get_user_meta( $user->ID, Module::AI_USER_DISABLED_META_KEY, true );
			$assistant_value = $is_assistant_disabled ? Module::AI_ASSISTANT_DISABLED : Module::AI_ASSISTANT_ENABLED;
			?>
			<tr>
				<th>
					<label for="<?php echo esc_attr( Module::AI_USER_DISABLED_META_KEY ); ?>">
						<?php echo esc_html__( 'AI assistant', 'elementor' ); ?>
					</label>
				</th>
				<td>
					<select name="<?php echo esc_attr( Module::AI_USER_DISABLED_META_KEY ); ?>" id="<?php echo esc_attr( Module::AI_USER_DISABLED_META_KEY ); ?>">
						<option value="<?php echo esc_attr( Module::AI_ASSISTANT_ENABLED ); ?>" <?php selected( Module::AI_ASSISTANT_ENABLED, $assistant_value ); ?>>
							<?php echo esc_html__( 'Enable', 'elementor' ); ?>
						</option>
						<option value="<?php echo esc_attr( Module::AI_ASSISTANT_DISABLED ); ?>" <?php selected( Module::AI_ASSISTANT_DISABLED, $assistant_value ); ?>>
							<?php echo esc_html__( 'Disable', 'elementor' ); ?>
						</option>
					</select>
				</td>
			</tr>
			<?php
		}
	}

	/**
	 * Save the settings in the "Personal Options".
	 *
	 * @param int $user_id - User ID.
	 *
	 * @return void
	 */
	protected function update_personal_options_settings( $user_id ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce already verified in `wp_verify_nonce`.
		$wpnonce = Utils::get_super_global_value( $_POST, '_wpnonce' );
		if ( ! wp_verify_nonce( $wpnonce, 'update-user_' . $user_id ) ) {
			return;
		}

		if ( ! $this->has_permissions_to_edit_user( $user_id ) ) {
			return;
		}

		$ai_value = empty( $_POST[ static::ENABLE_AI ] ) ? '0' : '1';

		update_user_option( $user_id, static::ENABLE_AI, sanitize_text_field( $ai_value ) );

		if ( $this->should_show_ai_assistant_preference() ) {
			$is_disabled = isset( $_POST[ Module::AI_USER_DISABLED_META_KEY ] )
				&& Module::AI_ASSISTANT_DISABLED === sanitize_text_field( wp_unslash( $_POST[ Module::AI_USER_DISABLED_META_KEY ] ) );

			if ( $is_disabled ) {
				update_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY, true );
			} else {
				delete_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY );
			}
		}
	}

	protected function should_show_ai_assistant_preference(): bool {
		return Module::is_ai_in_panels_active() && ! Module::is_ai_blocked_by_site();
	}

	/**
	 * Determine if the current user has permission to view/change preferences of a user.
	 *
	 * @param int $user_id
	 *
	 * @return bool
	 */
	protected function has_permissions_to_edit_user( $user_id ) {
		return current_user_can( 'edit_user', $user_id );
	}
}
