# frozen_string_literal: true

require "rbs"
require_relative "test_helper"

# sig/qrdx/models.rbs declares a reader for every field of every model, and nothing else.
class SignatureTest < Minitest::Test
  SIGNATURES = File.expand_path("../sig/qrdx/models.rbs", __dir__)

  def declarations
    _, _, decls = RBS::Parser.parse_signature(File.read(SIGNATURES))
    decls.flat_map { |decl| decl.is_a?(RBS::AST::Declarations::Module) ? decl.members : [decl] }
         .grep(RBS::AST::Declarations::Class)
  end

  def test_every_model_has_its_readers
    models = Qrdx.constants.map { |name| Qrdx.const_get(name) }.select { |value| value.is_a?(Class) && value < Qrdx::Model }
    declared = declarations.to_h do |decl|
      [decl.name.name.to_s, decl.members.grep(RBS::AST::Members::AttrReader).map(&:name).sort]
    end

    assert_equal models.map { |model| model.name.delete_prefix("Qrdx::") }.sort, declared.keys.sort
    models.each do |model|
      assert_equal model::FIELDS.keys.sort, declared.fetch(model.name.delete_prefix("Qrdx::")), model.name
    end
  end
end
