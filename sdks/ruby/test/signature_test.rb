# frozen_string_literal: true

require "rbs"
require_relative "test_helper"

# sig/qrdx/models.rbs is what `rake rbs` writes from the models and their schemas.
class SignatureTest < Minitest::Test
  SIGNATURES = File.expand_path("../sig/qrdx/models.rbs", __dir__)

  def test_the_models_signatures_are_up_to_date
    assert_equal QrdxTest::ModelsRBS.generate, File.read(SIGNATURES), "run `bundle exec rake rbs`"
  end

  def test_every_model_has_a_schema
    models = Qrdx.constants.map { |name| Qrdx.const_get(name) }
    models = models.select { |value| value.is_a?(Class) && value < Qrdx::Model }

    assert_equal models.map(&:name).sort, QrdxTest::MODEL_SCHEMAS.keys.map(&:name).sort
  end

  def test_the_signatures_parse
    _, _, declarations = RBS::Parser.parse_signature(File.read(SIGNATURES))

    refute_empty declarations
  end
end
